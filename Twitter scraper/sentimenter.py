from textblob import TextBlob
from json import loads, dumps
import re


def clean_tweet(tweet):
    '''
    Utility function to clean tweet text by removing links, special characters
    using simple regex statements.
    '''
    return ' '.join(re.sub("(@[A-Za-z0-9]+)|([^0-9A-Za-z \t])|(\\w+:\\/\\/\\S+)", " ", tweet).split())


def get_tweet_sentiment(tweet, intensity):
    ''' 
    Utility function to classify sentiment of passed tweet 
    using textblob's sentiment method 
    '''
    # create TextBlob object of passed tweet text
    analysis = TextBlob(clean_tweet(tweet))
    # set polarity
    if analysis.sentiment.polarity > intensity:
        return 'positive'
    elif analysis.sentiment.polarity < (-1 * intensity):
        return 'negative'
    else:
        return 'neutral'

def get_tweet_subjectivity(tweet, intensity):
    ''' 
    Utility function to classify subjectivity of passed tweet 
    using textblob's sentiment method 
    '''
    # create TextBlob object of passed tweet text
    analysis = TextBlob(clean_tweet(tweet))
    # set subjectivity
    if analysis.sentiment.subjectivity > intensity:
        return 'subjective'
    else:
        return 'objective'

with open("round_3_tweets_alt.json", "w") as outfile:
    with open("round_3_tweets.json", "r") as infile:
        for tweet in infile:
            tweetData = loads(tweet)
            tweetData["softSentiment"] = get_tweet_sentiment(tweetData["text"], .01)
            tweetData["mediumSentiment"] = get_tweet_sentiment(tweetData["text"], .2)
            tweetData["harshSentiment"] = get_tweet_sentiment(tweetData["text"], .5)
            tweetData["softSubjectivity"] = get_tweet_subjectivity(tweetData["text"], .1)
            tweetData["mediumSubjectivity"] = get_tweet_subjectivity(tweetData["text"], .3)
            tweetData["harshSubjectivity"] = get_tweet_subjectivity(tweetData["text"], .6)
            outfile.write(dumps(tweetData) + "\n")
