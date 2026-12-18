# Part number (SKU) extraction

Rules live in `packages/shared/src/sku.ts` (`SKU_RULES`, tested in `shared.test.ts`). No AI is involved.

**Today: one generic rule.** A token of 4 to 24 characters that contains a digit (letters, digits, and `- . /` inside). It rejects years, phone numbers, ZIP codes, dates, short pure numbers (under 5 digits) and measurements such as `3/4` or `1.25`. Part numbers are compared **normalised** (uppercase, letters and digits only), so `111-032`, `111032` and `rp 111032` match each other.

**Next: brand-specific rules.** Wolverine Brass, Delta and Novo number formats differ. With 2 or 3 sample catalogs, add rules (most specific first) such as a regex for a prefix and digit pattern, and add test cases from the real files. The list on each asset (`skus`) is editable by admins, and the worker rebuilds it whenever the PDF is replaced.

**How search uses them**: a query that looks like a part number (4+ letters/digits with a digit) is looked up exactly in `lib_sku` first, then by prefix; results show the page numbers.
