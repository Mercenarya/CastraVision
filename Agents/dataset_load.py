from pathlib import Path
import os
import sys
from datasets import load_dataset
from huggingface_hub import snapshot_download
import kagglehub
from kagglehub import KaggleDatasetAdapter

CURRENT = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(CURRENT, "..")
sys.path.append(ROOT)

ANALYTICS = os.path.join(CURRENT, "Analytics")
CREATIVE = os.path.join(CURRENT, "Creative")
THINKING = os.path.join(CURRENT, "Thinking")
PRODUCTS = os.path.join(CURRENT, "Products")
STRATEGY = os.path.join(CURRENT, "Strategy")

SUPPORTED_EXTS = {
    ".csv", ".tsv", ".json", ".jsonl", ".xml", ".parquet",
    ".feather", ".sqlite", ".sqlite3", ".db", ".db3", ".s3db",
    ".dl3", ".xls", ".xlsx", ".xlsm", ".xlsb", ".odf", ".ods", ".odt"
}

DIR_MAP = {
    "1": ANALYTICS,
    "2": CREATIVE,
    "3": THINKING,
    "4": STRATEGY,
}


def overall_installer(source: str):
    ds = load_dataset(source)
    return ds


def split_installer(source: str):
    train_ds = load_dataset(source, split="train")
    return train_ds


def directly_installer(source: str, directory: str):
    os.makedirs(directory, exist_ok=True)
    snapshot_download(
        repo_id=source,
        repo_type="dataset",
        local_dir=directory,
    )


def _resolve_kaggle_file_path(source: str, file_path: str) -> str:
    if file_path.strip():
        return file_path.strip()

    # Tải dataset về cache và tự chọn file đầu tiên có đuôi được hỗ trợ
    downloaded_dir = Path(kagglehub.dataset_download(source))
    for p in downloaded_dir.rglob("*"):
        if p.is_file() and p.suffix.lower() in SUPPORTED_EXTS:
            return str(p.relative_to(downloaded_dir)).replace("\\", "/")

    raise FileNotFoundError(f"Không tìm thấy file hỗ trợ nào trong dataset '{source}'.")


def kaggle_installer(source: str, target_dir: str, file_path: str = ""):
    resolved_path = _resolve_kaggle_file_path(source, file_path)
    df = kagglehub.dataset_load(
        KaggleDatasetAdapter.PANDAS,
        source,
        resolved_path,
    )

    os.makedirs(target_dir, exist_ok=True)
    out_name = Path(resolved_path).stem + ".parquet"
    out_file = os.path.join(target_dir, out_name)
    df.to_parquet(out_file, index=False)
    print(f"Đã tải '{resolved_path}' ({len(df)} dòng) và lưu tại: {out_file}")
    return df


def main():
    source_name = input("Enter Source (Ex: thebeautyapi/beautyproducts): ").strip()
    option = input("Enter Option (1: Overall, 2: Split, 3: Directly 4: Kaggle Installer ): ").strip()

    if option == "1":
        overall_installer(source_name)
    elif option == "2":
        split_installer(source_name)
    elif option in ("3", "4"):
        directories_slc = input("Directory:\n[1]: Analytics\n[2]: Creative\n[3]: Thinking\n[4]: Strategy\nSelect: ").strip()
        if directories_slc not in DIR_MAP:
            print("Lựa chọn thư mục không hợp lệ.")
            return

        assets_dir = input(f"Asset for {directories_slc}: ").strip()
        target_dir = os.path.join(DIR_MAP[directories_slc], assets_dir)

        if option == "3":
            directly_installer(source=source_name, directory=target_dir)
        else:
            file_in_dataset = input("File name inside Kaggle dataset (Enter để tự dò): ").strip()
            kaggle_installer(source=source_name, target_dir=target_dir, file_path=file_in_dataset)
    else:
        print("Option không hợp lệ.")


if __name__ == "__main__":
    main()