# backend/src/models/vehicle.py
from ..config.db import vehicles_col

def create_vehicle(data):
    res = vehicles_col.insert_one(data)
    return str(res.inserted_id)

def list_vehicles(query=None):
    return vehicles_col.find(query or {})

def get_vehicle(vehicle_id):
    return vehicles_col.find_one({"_id": vehicle_id})

def update_vehicle(vehicle_id, update):
    vehicles_col.update_one({"_id": vehicle_id}, {"$set": update})
    return True
