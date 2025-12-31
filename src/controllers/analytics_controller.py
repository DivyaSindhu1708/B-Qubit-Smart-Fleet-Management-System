from flask import Blueprint, request, jsonify
import numpy as np

analytics_bp = Blueprint("analytics", __name__, url_prefix="/api/analytics")

# Qiskit imports - we'll try to import what we need and degrade gracefully.
try:
    from qiskit import Aer
    from qiskit.utils import algorithm_globals
    from qiskit.algorithms import QAOA
    from qiskit.algorithms import NumPyMinimumEigensolver
    from qiskit_optimization import QuadraticProgram
    from qiskit_optimization.algorithms import MinimumEigenOptimizer
    QISKIT_OK = True
except Exception as e:
    QISKIT_OK = False
    _qiskit_import_error = str(e)


def _build_tsp_quadratic_program(dist_matrix):
    """
    Build QuadraticProgram for TSP using position-city binary variables x_{i,j}
    Minimizes sum_i dist[city_at_pos_i, city_at_pos_{i+1}]
    """
    n = dist_matrix.shape[0]
    qp = QuadraticProgram()
    # variable names in fixed order: x_0_0, x_0_1, ... x_0_{n-1}, x_1_0, ...
    for i in range(n):
        for j in range(n):
            qp.binary_var(name=f"x_{i}_{j}")

    # Objective: sum over positions i of dist[j,k] * x_{i,j} * x_{(i+1),k}
    linear = {f"x_{i}_{j}": 0.0 for i in range(n) for j in range(n)}
    quadratic = {}
    for i in range(n):
        ip1 = (i + 1) % n
        for j in range(n):
            for k in range(n):
                # add dist[j,k] * x_{i,j} * x_{ip1,k}
                a = f"x_{i}_{j}"
                b = f"x_{ip1}_{k}"
                # accumulate if duplicate key
                quadratic_key = (a, b)
                quadratic[quadratic_key] = quadratic.get(quadratic_key, 0.0) + float(dist_matrix[j, k])

    qp.minimize(linear=linear, quadratic=quadratic)

    # Constraints:
    # 1) For each position i: sum_j x_{i,j} == 1  (one city per position)
    for i in range(n):
        lin = {f"x_{i}_{j}": 1 for j in range(n)}
        qp.linear_constraint(linear=lin, sense='==', rhs=1, name=f"pos_{i}")

    # 2) For each city j: sum_i x_{i,j} == 1 (each city appears exactly once)
    for j in range(n):
        lin = {f"x_{i}_{j}": 1 for i in range(n)}
        qp.linear_constraint(linear=lin, sense='==', rhs=1, name=f"city_{j}")

    return qp


@analytics_bp.route("/optimize-tsp", methods=["POST"])
def optimize_tsp():
    """
    POST body:
    {
      "distance_matrix": [[0,1,2],[1,0,1],[2,1,0]],
      "method": "quantum" | "classical"
    }

    Returns: { route: [city indices in order], cost: <float>, method: "quantum"|"classical", info: {...} }
    """
    if not QISKIT_OK:
        return jsonify({"message": "Qiskit not available", "error": _qiskit_import_error}), 500

    data = request.json or {}
    mat = data.get("distance_matrix")
    method = data.get("method", "quantum")
    if mat is None:
        return jsonify({"message": "distance_matrix required"}), 400

    try:
        dist = np.array(mat, dtype=float)
    except Exception:
        return jsonify({"message": "distance_matrix must be a valid numeric square matrix"}), 400

    if dist.shape[0] != dist.shape[1]:
        return jsonify({"message": "distance_matrix must be square"}), 400

    n = dist.shape[0]
    if n < 2 or n > 5:
        return jsonify({"message": "n must be between 2 and 5 for this demo (keeps runtime small)"}), 400

    qp = _build_tsp_quadratic_program(dist)

    # Setup solver
    backend = Aer.get_backend('aer_simulator')
    quantum_instance = QuantumInstance(backend, shots=1024)

    if method == "classical":
        optimizer = MinimumEigenOptimizer(NumPyMinimumEigensolver())
    else:
        try:
            qaoa = QAOA(quantum_instance=quantum_instance, reps=1)
            optimizer = MinimumEigenOptimizer(qaoa)
        except Exception as e:
            # fallback to classical solver if QAOA fails locally
            optimizer = MinimumEigenOptimizer(NumPyMinimumEigensolver())

    try:
        result = optimizer.solve(qp)
    except Exception as e:
        return jsonify({"message": "solver error", "error": str(e)}), 500

    # result.x is assignment in the same order variables were created
    x = list(result.x)
    # map to route: for each position i (0..n-1) find j with x_{i,j} == 1
    route = []
    for i in range(n):
        found = None
        for j in range(n):
            idx = i * n + j
            val = int(round(x[idx]))
            if val == 1:
                found = j
                break
        if found is None:
            # unexpected: no assignment for position
            return jsonify({"message": "invalid solution from optimizer", "raw_x": x}), 500
        route.append(found)

    # compute cost
    cost = 0.0
    for i in range(n):
        a = route[i]
        b = route[(i + 1) % n]
        cost += float(dist[a, b])

    return jsonify({
        "route": route,
        "cost": float(cost),
        "method": method,
        "raw_result": {
            "fval": float(result.fval) if hasattr(result, "fval") else None,
            "status": getattr(result, "status", None)
        }
    })

