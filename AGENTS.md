# Instructions for agents updating products

This is a static Hebrew recommendation site for AliExpress products. The site is in `docs/`. Your job is to update products, not to change the site's code or design.

## Add or refresh products

1. Put the AliExpress Partner Hub export (`.xls`, from Product Center > Export selected) in `imports/`.
2. In the same commit, add `imports/names.json` with a Hebrew name and category for each new product:

```json
{
  "1005010264262081": { "name": "רובוט לניקוי חלונות עם שלט", "category": "לבית" }
}
```

3. Commit to the default branch. The "Update products" workflow merges the files into `docs/data/products.json`, removes commission data and deletes the files from `imports/`.
4. Check that the workflow run succeeded. If it failed, nothing changed; the log says which file and why.

## names.json

Keys are ProductId values, as strings. Every field is optional, and only the fields you include change:

- `name`: short Hebrew name, up to about 60 characters. State what the product is, plus the size, model or quantity. Use only facts from the original title. No superlatives.
- `category`: one of the category names in `docs/data/categories.json`.
- `hidden`: `true` removes the product from the site, `false` brings it back.
- `images`: extra image URLs (https). The main image from the export always stays first.

You can commit `names.json` alone to rename, recategorize or hide existing products.

## Rules

- Do not edit `docs/data/products.json` by hand. Prices, links and ratings come only from the export.
- Never change the `link` values. They are the owner's affiliate links.
- Existing products keep their Hebrew name, category and hidden state when a new export arrives.
- Export files contain the owner's commission data. If this repository is public, do not commit them. Ask the owner to use `admin.html` instead.
