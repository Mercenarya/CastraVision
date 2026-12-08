---
configs:
- config_name: default
  data_files:
  - split: train
    path: data/train-*
  - split: test
    path: data/test-*
dataset_info:
  features:
  - name: content
    dtype: string
  splits:
  - name: train
    num_bytes: 445199.82471516216
    num_examples: 1000
  - name: test
    num_bytes: 62773.17528483786
    num_examples: 141
  download_size: 194198
  dataset_size: 507973.0
---
# Dataset Card for "ad-copy-generation"

Formatted the dataset https://huggingface.co/datasets/jaykin01/advertisement-copy to follow the Llama V2 chat template for instruction tuning.

[More Information needed](https://github.com/huggingface/datasets/blob/main/CONTRIBUTING.md#how-to-contribute-to-the-dataset-cards)

