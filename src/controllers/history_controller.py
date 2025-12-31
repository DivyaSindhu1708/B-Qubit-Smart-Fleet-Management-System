# backend/src/controllers/history_controller.py
from flask import Blueprint, jsonify
from ..models.history import get_history

history_bp = Blueprint("history", __name__, url_prefix="/api/history")

@history_bp.route("", methods=["GET"])
def history():
    h = get_history()
    return jsonify({"history": h})
