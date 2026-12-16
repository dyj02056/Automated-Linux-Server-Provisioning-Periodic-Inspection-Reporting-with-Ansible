.PHONY: test
test:
	python -m unittest discover -s . -p "test_*.py" -t .
