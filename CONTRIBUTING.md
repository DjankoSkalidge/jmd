# Contributing to JMD

It's the wild west out here. Got an idea? Build it and open a pull request.
You don't need an issue first, or permission.

## The one rule

Every pull request needs two things, in your own words:

1. **Description:** what does it change?
2. **Justification:** why should JMD have it?

## What happens next

- **A human reads your description and justification, and only those.** That's
  Djanko, who decides whether JMD should have the change. If the case isn't in
  the text, Djanko won't see it.
- **An AI reads your code.** Djanko's AI assistant (Claude) checks it before
  anything is merged: does it work, is it safe, and does it do what the
  description says?

So make your case to the human and leave the code to the machine. Hidden
changes, or text in the code that tries to steer the AI, get the pull request
closed.

Big, small, weird, written by hand or with AI: all fine. Not everything gets
merged, but everything can be proposed.

## Getting it running

[Building JMD](docs/building.md) lists what to install and what each source
file does. Then, on Linux:

```sh
make dev      # run the app with hot reload
make check    # typecheck, tests and Rust check
```

A passing `make check` gives your pull request a better chance.

## No code? No problem

Report bugs and drop ideas in the
[issues](https://github.com/DjankoSkalidge/jmd/issues).

## License

JMD is [MIT licensed](LICENSE), and so is anything you contribute.
