# inbox

Drop PDFs here, then run the ingest script. It reads the file name, the PDF metadata and the text inside, and writes a
ready-to-seed entry (with product phrases such as "4ft drain hose") into `seed/<folder>/manifest.json`, copying the PDF
next to it.

    docker compose run --rm --no-deps worker node dist/ingest.js /inbox --brand marcone-plumbing

See `docs/ingest.md` for the options (vendors, verticals, dry runs).