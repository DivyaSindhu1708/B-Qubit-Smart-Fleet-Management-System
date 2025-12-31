# backend/src/models/user.py
from werkzeug.security import generate_password_hash, check_password_hash
from ..config.db import users_col

def create_user(user_data):
    # expects dict with name,email,password,role(optional)
    data = dict(user_data)
    data["password"] = generate_password_hash(data["password"])
    res = users_col.insert_one(data)
    return str(res.inserted_id)

def find_user_by_email(email):
    return users_col.find_one({"email": email})

def find_user_by_id(user_id):
    return users_col.find_one({"_id": user_id})

def verify_password(stored_hash, password):
    return check_password_hash(stored_hash, password)
