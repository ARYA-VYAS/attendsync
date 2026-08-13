import os
from flask import Flask, jsonify
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from dotenv import load_dotenv

load_dotenv()

from config import Config
from storage import init_store
from routes import api


def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    init_store(app.config["DATA_DIR"])

    jwt = JWTManager(app)

    origins = app.config["CORS_ORIGINS"]
    if origins == "*":
        CORS(app, resources={r"/api/*": {"origins": "*"}})
    else:
        CORS(app, resources={r"/api/*": {"origins": origins.split(",")}})

    limiter = Limiter(
        get_remote_address,
        app=app,
        default_limits=["200 per minute"],
        storage_uri="memory://",
    )

    app.register_blueprint(api, url_prefix="/api")

    from routes import apply_rate_limits
    apply_rate_limits(limiter)

    @jwt.expired_token_loader
    def expired_token(jwt_header, jwt_payload):
        return jsonify({"error": {"code": "TOKEN_EXPIRED", "message": "Token has expired."}}), 401

    @jwt.invalid_token_loader
    def invalid_token(error):
        return jsonify({"error": {"code": "INVALID_TOKEN", "message": "Invalid token."}}), 401

    @jwt.unauthorized_loader
    def missing_token(error):
        return jsonify({"error": {"code": "UNAUTHORIZED", "message": "Authorization required."}}), 401

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({"error": {"code": "NOT_FOUND", "message": "Resource not found."}}), 404

    @app.errorhandler(429)
    def rate_limited(e):
        return jsonify({"error": {"code": "RATE_LIMITED", "message": "Too many requests. Please wait."}}), 429

    @app.errorhandler(500)
    def internal_error(e):
        return jsonify({"error": {"code": "INTERNAL_ERROR", "message": "An unexpected error occurred."}}), 500

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=5000, debug=os.getenv("FLASK_ENV") == "development")
