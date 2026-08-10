import argparse
import os
import joblib
import pandas as pd

# ==================== CONFIGURATION ====================
MODEL_DIR = "./"
MODEL_NAME = "overall"                 # Options: "t1", "t2", "t3", "t4", "overall"
MODEL_TYPE = "linear_regression"  # Options: "linear_regression", "random_forest"
# =========================================================


# def encode_dap(dap):
#     return (dap - 80) // 10 + 1
#
#
# def build_features(dap, avg_fruits_per_plant):
#     return pd.DataFrame(
#         {
#             "dap_encoded": [encode_dap(dap)],
#             "avg_fruits_per_plant": [avg_fruits_per_plant],
#         }
#     )


def build_features(avg_fruits_per_plant):
    return pd.DataFrame({"avg_fruits_per_plant": [avg_fruits_per_plant]})


def tomatoWeightEstimation(avg_fruits_per_plant, model_name=MODEL_NAME, model_type=MODEL_TYPE):
    model_path = os.path.join(MODEL_DIR, f"{model_name}_{model_type}.pkl")
    if not os.path.exists(model_path):
        raise FileNotFoundError(f"'{model_name}_{model_type}' not found in '{MODEL_DIR}/'.")

    model = joblib.load(model_path)
    X = build_features(avg_fruits_per_plant)
    predicted_weight = model.predict(X)[0]

    print(f"Predicted avg_weight_per_plant: {predicted_weight:.3f}")
    return predicted_weight


# def main():
#     parser = argparse.ArgumentParser(
#         description="Predict avg_weight_per_plant from avg_fruits_per_plant."
#     )
#     parser.add_argument("--avg_fruits_per_plant", type=float, required=True, help="Average fruits per plant")
#     parser.add_argument("--model-name", default=MODEL_NAME, choices=["t1", "t2", "t3", "t4", "overall"])
#     parser.add_argument("--model-type", default=MODEL_TYPE, choices=["linear_regression", "random_forest"])
#     args = parser.parse_args()

#     tomatoWeightEstimation(args.avg_fruits_per_plant, args.model_name, args.model_type)


if __name__ == "__main__":
    main()
# tomato_count_result = (
#                         f"\nRaw: {tomato_counts.get('raw_count', 0)} \n"
#                         f"Semi-ripe: {tomato_counts.get('semi_ripe_count', 0)} \n"
#                         f"Ripe: {tomato_counts.get('ripe_count', 0)} \n"
#                         f"Total: {tomato_counts.get('total_count', 0)}"
#                     )