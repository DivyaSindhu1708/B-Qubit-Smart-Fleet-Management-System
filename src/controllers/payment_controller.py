# backend/src/controllers/payment_controller.py
from flask import Blueprint, request, jsonify
from ..models.payment import create_payment, list_payments

payment_bp = Blueprint("payment", __name__, url_prefix="/api/payments")

@payment_bp.route("", methods=["POST"])
def make_payment():
    data = request.json or {}
    pid = create_payment(data)
    return jsonify({"payment_id": pid}), 201

@payment_bp.route("", methods=["GET"])
def payments():
    p = list_payments()
    return jsonify({"payments": p})
