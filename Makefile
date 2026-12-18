# msupply.cms: the few commands you need. Everything here is a thin wrapper around docker compose.
.PHONY: up build down logs seed reset ingest smoke clean

up:            ## build and run the stack (no content is loaded)
	docker compose up --build -d
	@echo "Running. Load the demo content with:  make seed"
	@echo "Open http://localhost:8080"

build:         ## rebuild the images without starting
	docker compose build

down:          ## stop the stack (keeps the database, files and content)
	docker compose down

logs:          ## follow the logs
	docker compose logs -f --tail=100

seed:          ## load the demo content from seed/
	./seed.sh

reset:         ## delete all content and load seed/ again
	./reset.sh

ingest:        ## read the PDFs in inbox/ into seed entries (see docs/ingest.md)
	docker compose run --rm --no-deps worker node dist/ingest.js /inbox

smoke:         ## end-to-end check of a running stack
	infra/smoke-test.sh

clean:         ## stop and delete the database, files and content (full fresh start)
	docker compose down -v
