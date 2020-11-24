# TweetLean

TweetLean assesses what the political lean is for a set of tweets. We envision it being useful for seeing how users are reacting to a news story on Twitter, for example.

## Components

Our [Scraper](https://github.com/david-shortman/tweetlean/tree/master/Scraper) grabs tweets from Twitter lists that users pretag with a lean (left, right). It additionally performs sentiment and subjectivity analysis on the tweets.

Our [Modeler](https://github.com/david-shortman/tweetlean/tree/master/Modeler) transforms a list of tweets into vectors using word2vec and then runs an SMO classifier on the tweets to build a model to tag tweets as left leaning or right leaning. 

Our [Classifer](https://github.com/david-shortman/tweetlean/tree/master/Classifier) takes in an unclassified set of tweets and tags them as left leaning, right leaning, or nonpartisan.
