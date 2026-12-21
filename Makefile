# Phasor explorer (live at https://jacob-freedman.github.io/phasor-explorer/)
#   make serve            -> open locally at http://localhost:8000
#   make serve PORT=8080  -> another port
#   make phone            -> serve on the local network too, to open from a phone on the same Wi-Fi
#   make deploy           -> stamp file versions, commit and push (GitHub Pages rebuilds in ~1 min)
#   make deploy MSG="..." -> with a commit message
PORT ?= 8000

.PHONY: serve phone stamp deploy
serve:
	@echo "Phasor explorer at http://localhost:$(PORT)  (Ctrl-C to stop)"
	@(sleep 1 && open "http://localhost:$(PORT)/index.html") &
	@python3 -m http.server $(PORT) --bind 127.0.0.1

phone:
	@echo "On your phone (same Wi-Fi): http://$$(ipconfig getifaddr en0):$(PORT)/  (Ctrl-C to stop)"
	@python3 -m http.server $(PORT) --bind 0.0.0.0

# Each CSS/JS reference gets ?v=<content hash>, so browsers fetch fresh files after every deploy
# instead of reusing cached ones (GitHub Pages lets browsers cache files for 10 minutes).
stamp:
	@for f in style.css physics.js app.js; do \
	  h=$$(shasum $$f | cut -c1-8); \
	  sed -i '' -E "s#(href|src)=\"$$f(\?v=[0-9a-f]*)?\"#\1=\"$$f?v=$$h\"#" index.html; \
	done

deploy: stamp
	@git add -A && \
	  (git diff --cached --quiet && echo "Nothing new to deploy." || \
	   (git commit -q -m "$${MSG:-Update site}" && git push -q && echo "Pushed: $$(git log --oneline -1)"))
