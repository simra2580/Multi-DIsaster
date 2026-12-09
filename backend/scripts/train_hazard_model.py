from __future__ import annotations

import argparse
from datetime import datetime, timezone
from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, f1_score, precision_score, recall_score, roc_auc_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=(
            "Train one AegisGrid binary hazard model from a labelled CSV. "
            "The target must use 1=positive hazard outcome and 0=negative/no outcome."
        )
    )
    parser.add_argument("--csv", required=True, help="Path to the labelled CSV dataset.")
    parser.add_argument("--hazard", required=True, choices=["flood", "landslide", "cyclone", "wildfire", "drought"])
    parser.add_argument("--target", required=True, help="Binary target column (0/1).")
    parser.add_argument(
        "--positive-class-meaning",
        required=True,
        help="Plain-language meaning of target value 1 (e.g. observed flood event within 24 hours).",
    )
    parser.add_argument(
        "--features",
        required=True,
        help="Comma-separated numeric feature columns; use the same field names as live observations where applicable.",
    )
    parser.add_argument("--output-dir", default="artifacts/models")
    parser.add_argument("--test-size", type=float, default=0.2)
    parser.add_argument("--random-state", type=int, default=42)
    split = parser.add_mutually_exclusive_group(required=True)
    split.add_argument("--group-column", help="Group identifier (e.g. event_id or region_id); groups are kept entirely in train or test.")
    split.add_argument("--time-column", help="Timestamp column; latest records are held out as the test set.")
    return parser.parse_args()


def main() -> None:
    args = parse_args()
    feature_names = [name.strip() for name in args.features.split(",") if name.strip()]
    if not feature_names:
        raise SystemExit("At least one --features column is required.")
    if not 0.1 <= args.test_size <= 0.4:
        raise SystemExit("--test-size must be between 0.1 and 0.4.")

    frame = pd.read_csv(args.csv)
    required = [*feature_names, args.target]
    split_column = args.group_column or args.time_column
    if split_column not in frame.columns:
        raise SystemExit(f"Dataset is missing split column: {split_column}")
    missing = [name for name in required if name not in frame.columns]
    if missing:
        raise SystemExit(f"Dataset is missing required columns: {', '.join(missing)}")

    data = frame[[*required, split_column]].copy()
    data[args.target] = pd.to_numeric(data[args.target], errors="coerce")
    data = data.dropna(subset=[args.target])
    labels = sorted(data[args.target].unique().tolist())
    if labels != [0, 1]:
        raise SystemExit(
            f"Target must contain both binary labels 0 and 1; found {labels}. "
            "Document clearly what positive class 1 means."
        )

    for name in feature_names:
        data[name] = pd.to_numeric(data[name], errors="coerce")
    data = data.dropna(subset=[args.target])
    if len(data) < 50:
        raise SystemExit("At least 50 labelled rows are required for this starter training workflow.")
    if data[args.target].value_counts().min() < 2:
        raise SystemExit("Each target class needs at least two rows.")

    if args.time_column:
        timestamps = pd.to_datetime(data[args.time_column], errors="coerce", utc=True)
        valid = timestamps.notna()
        data = data.loc[valid].copy()
        timestamps = timestamps.loc[valid]
        order = timestamps.sort_values().index
        split_at = int(len(order) * (1.0 - args.test_size))
        train_idx, test_idx = order[:split_at], order[split_at:]
    else:
        from sklearn.model_selection import GroupShuffleSplit

        splitter = GroupShuffleSplit(
            n_splits=1,
            test_size=args.test_size,
            random_state=args.random_state,
        )
        train_positions, test_positions = next(
            splitter.split(data[feature_names], data[args.target], groups=data[args.group_column])
        )
        train_idx, test_idx = data.index[train_positions], data.index[test_positions]

    x_train, x_test = data.loc[train_idx, feature_names], data.loc[test_idx, feature_names]
    y_train = data.loc[train_idx, args.target].astype(int)
    y_test = data.loc[test_idx, args.target].astype(int)
    if set(y_train.unique()) != {0, 1} or set(y_test.unique()) != {0, 1}:
        raise SystemExit(
            "Both 0 and 1 labels must appear in train and held-out test sets. "
            "Use more labelled events or choose a suitable time/group split."
        )

    model = Pipeline([
        ("imputer", SimpleImputer(strategy="median")),
        ("classifier", RandomForestClassifier(
            n_estimators=300,
            min_samples_leaf=2,
            class_weight="balanced",
            random_state=args.random_state,
            n_jobs=-1,
        )),
    ])
    model.fit(x_train, y_train)
    probabilities = model.predict_proba(x_test)[:, list(model.classes_).index(1)]
    predictions = (probabilities >= 0.5).astype(int)

    metrics = {
        "test_rows": int(len(y_test)),
        "accuracy": round(float(accuracy_score(y_test, predictions)), 4),
        "precision": round(float(precision_score(y_test, predictions, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, predictions, zero_division=0)), 4),
        "f1": round(float(f1_score(y_test, predictions, zero_division=0)), 4),
    }
    if len(set(y_test.tolist())) == 2:
        metrics["roc_auc"] = round(float(roc_auc_score(y_test, probabilities)), 4)

    classifier = model.named_steps["classifier"]
    artifact = {
        "model": model,
        "model_version": "aegisgrid-random-forest-tree-shap-v2",
        "hazard_type": args.hazard,
        "feature_names": feature_names,
        "positive_class": 1,
        "classes": [int(value) for value in classifier.classes_],
        "feature_importances": {
            name: float(value)
            for name, value in zip(feature_names, classifier.feature_importances_)
        },
        "metrics": metrics,
        "training_rows": int(len(x_train)),
        "dataset_file_name": Path(args.csv).name,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "target_column": args.target,
        "validation_split": "chronological" if args.time_column else "group-held-out",
        "validation_split_column": split_column,
        "positive_class_meaning": args.positive_class_meaning,
        # A small, deterministic training-only reference sample anchors local TreeSHAP.
        "shap_background": x_train.sample(
            n=min(100, len(x_train)), random_state=args.random_state
        ).to_numpy(dtype=float).tolist(),
    }

    output_dir = Path(args.output_dir)
    output_dir.mkdir(parents=True, exist_ok=True)
    output_path = output_dir / f"{args.hazard}_model.joblib"
    joblib.dump(artifact, output_path)
    print(f"Saved model artifact: {output_path}")
    print(f"Held-out metrics: {metrics}")
    print("IMPORTANT: Review dataset licence, geography, time leakage, class balance and held-out performance before deployment.")
    print("Local explanations: TreeSHAP using the saved training-only background sample.")
    print("SHAP explains model output, not causality or a guaranteed disaster outcome.")


if __name__ == "__main__":
    main()
