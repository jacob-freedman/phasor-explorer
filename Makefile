# Serve the phasor explorer locally and open it in the default browser.
#   make serve            -> http://localhost:8000
#   make serve PORT=8080  -> another port
PORT ?= 8000

.PHONY: serve
serve:
	@echo "Phasor explorer at http://localhost:$(PORT)  (Ctrl-C to stop)"
	@(sleep 1 && open "http://localhost:$(PORT)/index.html") &
	@python3 -m http.server $(PORT) --bind 127.0.0.1
