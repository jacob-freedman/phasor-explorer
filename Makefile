# Serve the phasor explorer locally and open it in the default browser.
#   make serve            -> http://localhost:8000
#   make serve PORT=8080  -> another port
#   make phone            -> serve on the local network too, to open from a phone on the same Wi-Fi
#   make deploy           -> copy to the GitHub Pages repo, stamp file versions, commit and push
PORT ?= 8000
DEPLOY_DIR ?= /Users/jake/code/phasor-explorer
SITE_FILES = index.html style.css app.js physics.js Makefile

.PHONY: serve phone deploy
serve:
	@echo "Phasor explorer at http://localhost:$(PORT)  (Ctrl-C to stop)"
	@(sleep 1 && open "http://localhost:$(PORT)/index.html") &
	@python3 -m http.server $(PORT) --bind 127.0.0.1

phone:
	@echo "On your phone (same Wi-Fi): http://$$(ipconfig getifaddr en0):$(PORT)/  (Ctrl-C to stop)"
	@python3 -m http.server $(PORT) --bind 0.0.0.0

# Each CSS/JS reference gets ?v=<content hash>, so browsers fetch fresh files after every deploy
# instead of reusing cached ones (GitHub Pages lets browsers cache files for 10 minutes).
deploy:
	@cp $(SITE_FILES) $(DEPLOY_DIR)/
	@cd $(DEPLOY_DIR) && for f in style.css physics.js app.js; do \
	  h=$$(shasum $$f | cut -c1-8); \
	  sed -i '' -E "s#(href|src)=\"$$f(\?v=[0-9a-f]*)?\"#\1=\"$$f?v=$$h\"#" index.html; \
	done
	@cd $(DEPLOY_DIR) && git add -A && \
	  (git diff --cached --quiet && echo "Nothing new to deploy." || \
	   (git commit -q -m "$${MSG:-Update site}" && git push -q && echo "Pushed: $$(git log --oneline -1)"))
