# backend/src/server.py
import os
from flask import Flask, jsonify
from flask_cors import CORS

# ensure current folder is importable
app = Flask(__name__)
CORS(app)

# register blueprints
from src.controllers.auth_controller import auth_bp
from src.controllers.fleet_controller import fleet_bp
from src.controllers.analytics_controller import analytics_bp
from src.controllers.payment_controller import payment_bp
from src.controllers.history_controller import history_bp

app.register_blueprint(auth_bp)
app.register_blueprint(fleet_bp)
app.register_blueprint(analytics_bp)
app.register_blueprint(payment_bp)
app.register_blueprint(history_bp)

@app.route("/")
def index():
    return jsonify({"message": "Qubit Fleet Backend (analytics ready)"})


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    # Run from backend/src -> python server.py
    app.run(host="0.0.0.0", port=port, debug=True)
