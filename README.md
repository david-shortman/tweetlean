# TweetLean

A 2019 college project that tried to tell whether a tweet leans left or right, regraded in 2026 as a learning exercise.

**The short version:** our strictest model reported 95.4% accuracy. Always answering "irrelevant" scores 95.3%.

The site in [`docs/`](docs/) is written for people new to the subject. It explains machine learning from scratch, follows how computers went from counting words to language models, and uses this project's mistakes to show how to judge a result. To view it locally:

```bash
python3 -m http.server --directory docs
```

## Run the models in your browser

[`docs/live.html`](docs/live.html) runs the original 2019 model on any text, using the weights saved in [`Models/`](Models), next to MiniLM and SmolLM2-135M. The two modern models download from Hugging Face only when you ask for them.

```bash
node analysis/check_live.mjs
```

This checks the browser version against the labels from 2019. [`analysis/live.py`](analysis/live.py) builds the files the page uses.

After changing anything in `docs/`, run `python3 analysis/stamp.py` so browsers don't mix old and new files.

## Rerun the numbers

Every measured number on the site comes from [`analysis/experiments.py`](analysis/experiments.py), which uses the data already in this repo.

```bash
pip install -r analysis/requirements.txt
python analysis/experiments.py
```

- The original used Weka's SMO classifier. The rerun uses a close scikit-learn equivalent.
- [`analysis/blind_labels.json`](analysis/blind_labels.json) holds the 120 guesses Claude made without seeing the labels.

## The original project

Built for CS 491 (Social Media Data Analytics) at the University of Alabama, spring 2019. The code is unchanged. The write-ups are the [report](TweetLean%20Report.pdf) and [presentation](TweetLean%20Presentation.pdf).

- [Scraper](Scraper) collects tweets from Twitter lists, tags each with its list's lean, and adds sentiment and subjectivity ratings.
- [Modeler](Modeler) turns tweets into word2vec vectors and trains an SMO classifier.
- [Classifier](Classifier) labels new tweets as left leaning, right leaning or irrelevant.
- [results-site](results-site) is the source of the original results app. Its built version is in [`docs/original/`](docs/original/).
