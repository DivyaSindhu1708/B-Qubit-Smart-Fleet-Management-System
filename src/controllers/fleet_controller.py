# backend/src/controllers/fleet_controller.py
from flask import Blueprint, request, jsonify
from ..models.vehicle import create_vehicle, list_vehicles, get_vehicle, update_vehicle
from ..models.delivery import create_delivery, list_deliveries, update_delivery
from ..models.history import log_event

fleet_bp = Blueprint("fleet", __name__, url_prefix="/api/fleet")

@fleet_bp.route("/vehicles", methods=["POST"])
def add_vehicle():
    data = request.json or {}
    vid = create_vehicle(data)
    log_event({"type":"vehicle_create","vehicle_id": vid})
    return jsonify({"vehicle_id": vid}), 201

@fleet_bp.route("/vehicles", methods=["GET"])
def get_vehicles():
    v = list_vehicles()
    return jsonify({"vehicles": v})

@fleet_bp.route("/deliveries", methods=["POST"])
def add_delivery():
    data = request.json or {}
    did = create_delivery(data)
    log_event({"type":"delivery_create","delivery_id": did})
    return jsonify({"delivery_id": did}), 201

@fleet_bp.route("/deliveries", methods=["GET"])
def get_deliveries():
    d = list_deliveries()
    return jsonify({"deliveries": d})

@fleet_bp.route("/deliveries/<delivery_id>", methods=["PATCH"])
def update_delivery_route(delivery_id):
    data = request.json or {}
    update_delivery(delivery_id, data)
    log_event({"type":"delivery_update","delivery_id": delivery_id})
    return jsonify({"message":"ok"})
