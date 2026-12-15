# JMD

A lightweight markdown editor for Linux and Windows. You edit the formatted
document directly, with no separate source view, and the formatting tools sit
in a panel on the side. Files are saved as plain `.md`.

See the [user guide](docs/user-guide.md) for what it can do.

## Install

Download the package for your system from the
[Releases page](https://github.com/DjankoSkalidge/jmd/releases).
If there is no release for the version you want, [build it yourself](docs/building.md).

### Linux

| Distribution | File | Install |
|---|---|---|
| Debian, Ubuntu, Mint, Pop!_OS | `JMD_<version>_amd64.deb` | `sudo apt install ./JMD_*_amd64.deb` |
| Fedora, RHEL | `JMD-<version>-1.x86_64.rpm` | `sudo dnf install ./JMD-*.x86_64.rpm` |
| openSUSE | `JMD-<version>-1.x86_64.rpm` | `sudo zypper install ./JMD-*.x86_64.rpm` |
| Arch, Manjaro | `JMD-<version>-1-x86_64.pkg.tar.zst` | `sudo pacman -U ./JMD-*.pkg.tar.zst` |
| Any distribution | `JMD_<version>_amd64.AppImage` | see below |

The `.deb`, `.rpm` and Arch packages add JMD to your app menu and to the
"Open with" list for `.md` files. They use your system's WebKitGTK, which
the package manager installs if needed.

**AppImage:** no installation needed. Make it executable and run it:

```sh
chmod +x JMD_*_amd64.AppImage
./JMD_*_amd64.AppImage
```

AppImages need FUSE 2. If it doesn't start, install it
(`sudo apt install libfuse2t64` on Ubuntu 24.04+, `sudo apt install libfuse2`
on older Ubuntu/Debian), or run it with `--appimage-extract-and-run`.

**Uninstall:** `sudo apt remove jmd`, `sudo dnf remove jmd`,
`sudo zypper remove jmd` or `sudo pacman -R jmd`. For the AppImage, delete
the file.

### Windows

Requires Windows 10 or 11 (64-bit).

1. Download `JMD_<version>_x64-setup.exe`.
2. Run it. It installs for your user account, so no administrator rights are
   needed, and adds JMD to the Start menu.
3. The installer isn't code-signed yet, so Windows SmartScreen may show
   **"Windows protected your PC"**. Click **More info → Run anyway**.

JMD uses Microsoft Edge WebView2, which comes with Windows 11 and up-to-date
Windows 10. If it's missing, the installer downloads it (this needs an
internet connection).

**Uninstall:** Settings → Apps → Installed apps → JMD → Uninstall.

## Contributing

Build something and open a pull request. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
