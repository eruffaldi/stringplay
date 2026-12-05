IMAGE_NAME = stringplay
BUILD_DIR = dist

.PHONY: all dev test build pages clean

all: build

test:
	docker build --target test -t $(IMAGE_NAME):test .

dev:
	docker build --target dev -t $(IMAGE_NAME):dev .
	docker run --rm -it -v $(PWD)/src:/app/src -p 3000:3000 $(IMAGE_NAME):dev

build: test
	@mkdir -p $(BUILD_DIR)
	docker build --target builder -t $(IMAGE_NAME):build .
	docker run --rm -v $(PWD)/$(BUILD_DIR):/app/dist $(IMAGE_NAME):build npm run package

pages: test
	docker build --target builder -t $(IMAGE_NAME):build .
	docker run --rm -v $(PWD):/out $(IMAGE_NAME):build sh -c "npm run pages && cp index.html .nojekyll /out/"

clean:
	rm -rf $(BUILD_DIR) node_modules
	docker rmi -f $(IMAGE_NAME):test $(IMAGE_NAME):build $(IMAGE_NAME):dev 2>/dev/null || true
