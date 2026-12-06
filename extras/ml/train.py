"""
Train the WebShield URL phishing model.

Default dataset: PhiUSIIL Phishing URL Dataset (UCI) — columns "URL" and "label",
where label 1 = legitimate and 0 = phishing.

Usage:
    python train.py                                   # uses ../dataset/PhiUSIIL_Phishing_URL_Dataset.csv
    python train.py --data my.csv --url-col url --label-col status --phishing-value phishing

Output: model.joblib (pipeline + metadata) used by app.py
"""
import argparse
import json
import os
import time

import joblib
import numpy as np
import pandas as pd
from scipy.sparse import csr_matrix, hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler

from features import FEATURE_NAMES, extract_features, normalize_url

HERE = os.path.dirname(os.path.abspath(__file__))


def parse_args():
    p = argparse.ArgumentParser(description="Train WebShield phishing URL model")
    p.add_argument("--data", default=os.path.join(HERE, "..", "dataset", "PhiUSIIL_Phishing_URL_Dataset.csv"))
    p.add_argument("--url-col", default="URL")
    p.add_argument("--label-col", default="label")
    p.add_argument("--phishing-value", default="0",
                   help="Value in the label column that means PHISHING (PhiUSIIL: 0)")
    p.add_argument("--max-rows", type=int, default=0, help="Use only N rows (quick experiments)")
    p.add_argument("--out", default=os.path.join(HERE, "model.joblib"))
    return p.parse_args()


def build_matrix(urls, vectorizer, scaler, fit=False):
    normalized = [normalize_url(u) for u in urls]
    feats = pd.DataFrame([extract_features(u) for u in normalized])[FEATURE_NAMES]
    if fit:
        X_text = vectorizer.fit_transform(normalized)
        X_num = scaler.fit_transform(feats)
    else:
        X_text = vectorizer.transform(normalized)
        X_num = scaler.transform(feats)
    return hstack([X_text, csr_matrix(X_num)]).tocsr()


def main():
    args = parse_args()
    print(f"Loading {args.data} ...")
    df = pd.read_csv(args.data, usecols=[args.url_col, args.label_col], low_memory=False)
    df = df.dropna().drop_duplicates(subset=[args.url_col])
    if args.max_rows:
        df = df.sample(n=min(args.max_rows, len(df)), random_state=42)

    # y = 1 means PHISHING, regardless of how the dataset encodes it
    y = (df[args.label_col].astype(str).str.strip().str.lower() == str(args.phishing_value).lower()).astype(int).values
    urls = df[args.url_col].astype(str).values
    print(f"{len(df):,} URLs — phishing: {y.sum():,}  legitimate: {(1 - y).sum():,}")
    if y.sum() == 0 or y.sum() == len(y):
        raise SystemExit("Only one class found — check --label-col and --phishing-value.")

    X_tr_urls, X_te_urls, y_tr, y_te = train_test_split(urls, y, test_size=0.2, random_state=42, stratify=y)

    vectorizer = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), max_features=200_000, sublinear_tf=True, min_df=2)
    scaler = StandardScaler()

    t = time.time()
    X_tr = build_matrix(X_tr_urls, vectorizer, scaler, fit=True)
    X_te = build_matrix(X_te_urls, vectorizer, scaler)
    print(f"Features built in {time.time() - t:.1f}s — {X_tr.shape[1]:,} columns")

    t = time.time()
    model = LogisticRegression(max_iter=2000, C=4.0, solver="liblinear", class_weight="balanced")
    model.fit(X_tr, y_tr)
    print(f"Trained in {time.time() - t:.1f}s")

    proba = model.predict_proba(X_te)[:, 1]
    pred = (proba >= 0.5).astype(int)
    report = classification_report(y_te, pred, target_names=["legitimate", "phishing"], digits=4)
    auc = roc_auc_score(y_te, proba)
    cm = confusion_matrix(y_te, pred)
    print("\n" + report)
    print(f"ROC-AUC: {auc:.4f}")
    print(f"Confusion matrix [[TN FP] [FN TP]]:\n{cm}")

    metrics = {
        "trained_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "rows": int(len(df)),
        "test_rows": int(len(y_te)),
        "roc_auc": round(float(auc), 4),
        "accuracy": round(float((pred == y_te).mean()), 4),
        "confusion_matrix": cm.tolist(),
    }
    joblib.dump({
        "model": model,
        "vectorizer": vectorizer,
        "scaler": scaler,
        "feature_names": FEATURE_NAMES,
        "positive_class": "phishing",
        "version": "webshield-v3",
        "metrics": metrics,
    }, args.out, compress=3)
    with open(os.path.join(HERE, "metrics.json"), "w") as f:
        json.dump(metrics, f, indent=2)
    print(f"\nSaved model to {args.out}")


if __name__ == "__main__":
    np.random.seed(42)
    main()
