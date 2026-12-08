---
license: cc-by-nc-4.0
task_categories:
  - image-to-text
  - tabular-classification
  - text-classification
  - feature-extraction
language:
  - en
tags:
  - beauty
  - skincare
  - ingredients
  - cosmetics
  - makeup
  - machine-learning
  - computer-vision
pretty_name: "The Beauty API: Skincare & Cosmetics Products Dataset (Sample)"
size_categories:
  - 1K<n<10K
---

# The Beauty API: Skincare & Cosmetics Products Dataset

A sample of **The Complete Archive**, with beauty product details, structured ingredient data, barcodes and product images. Use it to explore the schema, prototype ingredient search or test an import into your own catalogue.

**Release: 2026.12 (4 December 2026).** This repository contains the sample. The full catalogue is available through [The Complete Archive](https://thebeautyapi.com/products/complete-archive).

## What you can build

- **Ingredient explorers:** Combine label names, INCI links and ingredient functions to explain what a product contains.
- **Product catalogues:** Display product names, sizes, shades, packaging and images in your own interface.
- **Preference matching:** Find ingredients by name or function while retaining the sections and kit components they belong to.
- **Research and prototyping:** Work with product text, ingredient relationships and images in a local workflow.

Ingredient metadata includes functions, reference ratings, chemical identifiers and synonyms. Product fields include directions, benefits and warnings. See the website's [coverage FAQ](https://thebeautyapi.com/faq) for coverage information.

## Files and formats

| File | Contents |
| --- | --- |
| `beauty_data.jsonl` | One product per line, with ingredient lists, sections or kit components nested inside it. |
| `beauty_data.csv` | One product per row. Barcode arrays and ingredient structures are stored as JSON text in quoted cells. |
| `images/` | Product images matched through `image_name`. |

This Hugging Face sample uses a single product table. The Complete Archive additionally provides relational CSV tables and a SQLite database, with a separate schema guide. Dataset IDs are numeric integers; the hosted API uses UUIDs.

Files use UTF-8. Use a CSV parser that supports quoted commas, quotes and line breaks. Parse the structured CSV cells as JSON to recover their arrays and objects.

## Products data

| Field | Type in JSONL | Description |
| --- | --- | --- |
| `id` | integer | Product ID; gaps can remain after deduplication. |
| `brand` | string or null | Brand name. |
| `name` | string or null | Product name. |
| `image_name` | string or null | Image filename inside `images/`. |
| `category` | string or null | Broad product category. |
| `origin` | string or null | Country of the brand's headquarters, where known. |
| `countries_of_sale` | array of strings or null | Recorded sales markets as country codes. This does not imply worldwide availability. |
| `product_type` | string or null | Product structure, such as a single item or set. |
| `subcategory` | string or null | More specific product classification. |
| `size` | string or null | Declared size, including unit or pack wording. |
| `packaging` | string or null | Packaging description, such as a bottle, tube or jar. |
| `pack_count` | integer or null | Number of items in the pack, when known. |
| `shade_name` | string or null | Supplied shade name. |
| `benefits` | string or null | Reported product benefits. |
| `directions` | string or null | Directions for use; may contain line breaks. |
| `warnings` | string or null | Supplied warnings; may contain line breaks. |
| `ingredients_raw` | string or null | Product-level ingredient declaration. Original text and line breaks are preserved where available. Null when unavailable. |
| `contains_fragrance` | boolean or null | Fragrance flag. |
| `contains_drying_alcohol` | boolean or null | Drying-alcohol flag. |
| `contains_parabens` | boolean or null | Paraben flag. |
| `contains_sulfates` | boolean or null | Sulfate flag. |
| `contains_silicones` | boolean or null | Silicone flag. |
| `gtin14` | array of strings | Canonical 14-digit barcode values, or an empty array. Keep leading zeros. |
| `barcode_matches` | array of objects | Barcode assignments with `gtin14`, `kind` and `is_primary`. Kind is `unit` or `variant`. |

Categories include `skincare`, `suncare`, `makeup`, `nails`, `haircare`, `body/bath`, `fragrance`, `other`, `deodorants`, `oral-care`, `tools_accessories` and `devices`. Subcategory and product-type values are text rather than closed enumerations.

Scalar nulls become blank CSV cells. Boolean flags use `true`, `false` or a blank cell for null; null means unknown. JSONL and CSV do not include the release stamps carried by the Archive's SQLite database.

## Ingredients data

A product has exactly one top-level formula field:

| Field | Structure |
| --- | --- |
| `ingredients` | Ordered ingredient array, or null when unavailable. |
| `ingredient_sections` | Array of sections, each with `position`, `heading` and `ingredients`. |
| `components` | Array of kit components, each with `position`, `name` and either `ingredients` or `ingredient_sections`. |

For example, a cleanser can have a single ingredient list, a sunscreen can have active and inactive sections, and a kit can have separate cleanser and serum components. Keep these boundaries when displaying or comparing formulas.

Positions start at zero independently within each ingredient list and each list of sections or components. Section headings and component names can be null. Recognized headings are normalized to `Ingredients`, `Active ingredients`, `Inactive ingredients`, `Medicinal ingredients`, `Non-medicinal ingredients` or `May contain`; other headings retain their wording. `ingredients_raw` stays at product level.

In JSONL, the other formula fields are omitted. CSV has a column for each alternative: an omitted alternative is a blank cell, a selected null list is the JSON text `null`, and an empty list is `[]`. Sections and components are JSON-encoded arrays. The CSV-only `ingredients_simple` column joins flat-list label names with `|`; it is blank for sectioned or component-based products. Use the structured fields to retain the formula boundaries.

### Ingredient entries

| Field | Type | Description |
| --- | --- | --- |
| `position` | integer | Zero-based position within this list. |
| `label_name` | string | Ingredient wording with approved spelling corrections. |
| `concentration` | number or null | Declared percentage, where supplied. |
| `ingredient_id` | integer or null | Canonical ingredient identity. |
| `name` | string or null | Canonical ingredient name. |
| `rating` | string or null | Reference class: `direct actives`, `supporting actives` or `sensitizers`. |
| `irritancy` | string or null | Reported 0–5 score or range, such as `0` or `0-3`. |
| `comedogenicity` | string or null | Reported 0–5 score or range. |
| `functions` | array of strings or null | Ingredient functions, such as humectant or solvent. |
| `cas_number` | string or null | CAS Registry Number. |
| `ec_number` | string or null | EC identifier. |
| `ph_eur_name` | string or null | European Pharmacopoeia name. |
| `iupac_name` | string or null | IUPAC name. |
| `other_names` | string or null | Synonyms as text. |
| `category` | string or null | Ingredient tag: `fragrance`, `drying_alcohol`, `parabens`, `sulfates` or `silicones`. |

An unmatched label retains its position, label name and concentration, with a null `ingredient_id` and null dictionary fields. A matched entry can have an empty `functions` array. Reference ratings describe ingredients and do not establish finished-product safety.

## Licensing

This sample is provided under **CC BY-NC 4.0** for non-commercial research and evaluation.

For commercial applications, catalogue enrichment or model training, see [The Complete Archive](https://thebeautyapi.com/products/complete-archive) for licensing and full dataset downloads.
