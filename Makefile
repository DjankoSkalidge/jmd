# JMD build targets. Run `make` (or `make help`) to list them.
#
# Finished packages are copied to ./packages/.

SHELL := /bin/bash
.DEFAULT_GOAL := help

VERSION    := $(shell node -p "require('./src-tauri/tauri.conf.json').version" 2>/dev/null)
BUNDLE     := src-tauri/target/release/bundle
OUT        := packages
TAURI      := npm run tauri --
WIN_TARGET := x86_64-pc-windows-msvc
WIN_BUNDLE := src-tauri/target/$(WIN_TARGET)/release/bundle

# rustup's cargo, and LLVM's tools (llvm-rc, lld-link) for Windows builds.
# Ubuntu installs those under /usr/lib/llvm-<version>/bin, not on PATH.
LLVM_BIN := $(lastword $(sort $(wildcard /usr/lib/llvm-*/bin)))
export PATH := $(HOME)/.cargo/bin:$(if $(LLVM_BIN),$(LLVM_BIN):)$(PATH)

# AppImage tooling: run without FUSE, and don't strip (linuxdeploy's strip
# fails on libraries from newer distros).
APPIMAGE_ENV := APPIMAGE_EXTRACT_AND_RUN=1 NO_STRIP=true

.PHONY: help dev test check deb rpm pacman appimage linux exe all \
        setup-windows check-windows icons clean distclean

help: ## Show this help
	@echo "JMD $(VERSION): make <target>"
	@echo
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*## "} {printf "  \033[1m%-15s\033[0m %s\n", $$1, $$2}'
	@echo
	@echo "Packages are copied to ./$(OUT)/"

node_modules: package.json package-lock.json
	npm install
	@touch node_modules

# ---------------------------------------------------------------- develop

dev: node_modules ## Run the app with hot reload
	$(TAURI) dev

test: node_modules ## Run the tests
	npm test

check: node_modules ## Typecheck, test, and check the Rust code
	npx tsc --noEmit
	npm test
	cd src-tauri && cargo check

# ---------------------------------------------------------------- Linux

deb: node_modules ## Build a .deb (Debian, Ubuntu, Mint)
	$(TAURI) build --bundles deb
	@$(MAKE) --no-print-directory collect FROM="$(BUNDLE)/deb/*.deb"

rpm: node_modules ## Build an .rpm (Fedora, openSUSE)
	$(TAURI) build --bundles rpm
	@$(MAKE) --no-print-directory collect FROM="$(BUNDLE)/rpm/*.rpm"

pacman: node_modules ## Build a pacman package (Arch, Manjaro)
	$(TAURI) build --bundles pacman
	@$(MAKE) --no-print-directory collect FROM="$(BUNDLE)/pacman/*.pkg.tar.zst"

appimage: node_modules ## Build an AppImage (any distro, one large file)
	$(APPIMAGE_ENV) $(TAURI) build --bundles appimage
	@$(MAKE) --no-print-directory collect FROM="$(BUNDLE)/appimage/*.AppImage"

linux: node_modules ## Build .deb, .rpm and AppImage in one go
	$(APPIMAGE_ENV) $(TAURI) build --bundles deb,rpm,appimage
	@$(MAKE) --no-print-directory collect FROM="$(BUNDLE)/deb/*.deb $(BUNDLE)/rpm/*.rpm $(BUNDLE)/appimage/*.AppImage"

# ---------------------------------------------------------------- Windows

exe: node_modules check-windows ## Build a Windows installer (.exe), cross-compiled
	$(TAURI) build --runner cargo-xwin --target $(WIN_TARGET) --bundles nsis
	@$(MAKE) --no-print-directory collect FROM="$(WIN_BUNDLE)/nsis/*.exe"

setup-windows: ## Install what `make exe` needs (asks for sudo)
	sudo apt install -y nsis lld llvm
	rustup target add $(WIN_TARGET)
	cargo install --locked cargo-xwin

check-windows:
	@missing=0; \
	for tool in makensis lld-link llvm-rc cargo-xwin; do \
	  command -v $$tool >/dev/null || { echo "missing: $$tool"; missing=1; }; \
	done; \
	rustup target list --installed | grep -qx $(WIN_TARGET) || { echo "missing: Rust target $(WIN_TARGET)"; missing=1; }; \
	if [ $$missing = 1 ]; then echo; echo "Run 'make setup-windows' first."; exit 1; fi

# ---------------------------------------------------------------- all

all: linux exe ## Build every package: .deb, .rpm, AppImage and .exe

# ---------------------------------------------------------------- misc

icons: node_modules ## Make all app icons from one image: make icons ICON=logo.png
	@test -n "$(ICON)" || { echo "Usage: make icons ICON=path/to/square-1024.png"; exit 1; }
	$(TAURI) icon "$(ICON)"

clean: ## Remove built frontend and collected packages
	rm -rf dist $(OUT)

distclean: clean ## Also remove Rust build output and node_modules
	rm -rf src-tauri/target node_modules

# Copy finished packages to ./packages and list them.
collect:
	@mkdir -p $(OUT)
	@for f in $(FROM); do [ -e "$$f" ] && cp "$$f" $(OUT)/ && echo "→ $(OUT)/$$(basename "$$f") ($$(du -h "$$f" | cut -f1))"; done; true
