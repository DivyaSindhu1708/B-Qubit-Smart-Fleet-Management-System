# backend/src/controllers/auth_controller.py
from flask import Blueprint, request, jsonify
from src.models.user import create_user, find_user_by_email, verify_password

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")

@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.json or {}
    if not all(k in data for k in ("name", "email", "password")):
        return jsonify({"message":"name,email,password required"}), 400
    if find_user_by_email(data["email"]):
        return jsonify({"message":"User exists"}), 400
    uid = create_user({"name": data["name"], "email": data["email"], "password": data["password"], "role": data.get("role","customer")})
    return jsonify({"user_id": uid}), 201

@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.json or {}
    if not all(k in data for k in ("email","password")):
        return jsonify({"message":"email,password required"}), 400
    user = find_user_by_email(data["email"])
    if not user or not verify_password(user["password"], data["password"]):
        return jsonify({"message":"Invalid credentials"}), 401
    # For demo return basic user info (no JWT)
    return jsonify({"message":"success","user":{"_id": user["_id"], "email": user["email"], "name": user.get("name")}})
