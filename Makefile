REPO ?= StormKiln/magic-woods-site
PORT ?= 8000

.PHONY: serve pages pages-status

serve:
	python3 -m http.server $(PORT)

pages:
	gh api -X POST repos/$(REPO)/pages -f 'source[branch]=main' -f 'source[path]=/'

pages-status:
	gh api repos/$(REPO)/pages --jq '{url: .html_url, status: .status}'
	gh api repos/$(REPO)/pages/builds/latest --jq '{status: .status, error: .error.message}'
