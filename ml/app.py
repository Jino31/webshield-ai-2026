"""
WebShield ML service.
Run:  uvicorn app:app --port 8000
"""
import os

import joblib
import pandas as pd
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from scipy.sparse import csr_matrix, hstack

from features import extract_features, normalize_url

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH = os.environ.get("MODEL_PATH", os.path.join(HERE, "model.joblib"))

app = FastAPI(title="WebShield ML API", version="3.0")

bundle = None
if os.path.exists(MODEL_PATH):
    bundle = joblib.load(MODEL_PATH)
    print(f"Loaded {bundle.get('version')} from {MODEL_PATH}")
else:
    print(f"WARNING: {MODEL_PATH} not found. Run `python train.py` first.")


class URLRequest(BaseModel):
    url: str = Field(..., min_length=1, max_length=2048)


@app.get("/")
def health():
    return {
        "status": "ok" if bundle else "no_model",
        "model_version": bundle.get("version") if bundle else None,
        "metrics": bundle.get("metrics") if bundle else None,
    }


@app.post("/predict")
def predict(req: URLRequest):
    if bundle is None:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train.py first.")
    url = req.url.strip()
    if not url:
        raise HTTPException(status_code=400, detail="URL cannot be empty.")

    normalized = normalize_url(url)
    features = extract_features(normalized)
    X_text = bundle["vectorizer"].transform([normalized])
    X_num = bundle["scaler"].transform(pd.DataFrame([features])[bundle["feature_names"]])
    X = hstack([X_text, csr_matrix(X_num)]).tocsr()

    phishing_probability = float(bundle["model"].predict_proba(X)[0][1])  # class 1 = phishing
    is_phishing = phishing_probability >= 0.5

    return {
        "url": url,
        "model_version": bundle.get("version"),
        "status": "Phishing" if is_phishing else "Legitimate",
        "phishing_probability": round(phishing_probability * 100, 2),
        "confidence": round((phishing_probability if is_phishing else 1 - phishing_probability) * 100, 2),
        "features": features,
    }
