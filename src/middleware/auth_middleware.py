# backend/src/middleware/auth_middleware.py
# Minimal placeholder. We are NOT enforcing auth for quick demo.
# Kept to preserve folder structure and for future extension.
def token_required(f):
    def wrapper(*args, **kwargs):
        # For this quick demo we won't enforce tokens.
        return f(*args, **kwargs)
    wrapper.__name__ = f.__name__
    return wrapper
