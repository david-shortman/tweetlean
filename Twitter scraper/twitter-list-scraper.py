from twitter import TwitterStream, OAuth, TwitterResponse, Twitter
import config
from json import dumps
from time import time
import sys
from textblob import TextBlob
import re

auth = OAuth(config.access_key,
             config.access_secret,
             config.consumer_key,
             config.consumer_secret)
t = Twitter(auth=auth, secure=True)


def clean_tweet(tweet):
    '''
    Utility function to clean tweet text by removing links, special characters
    using simple regex statements.
    '''
    return ' '.join(re.sub("(@[A-Za-z0-9]+)|([^0-9A-Za-z \t])|(\\w+:\\/\\/\\S+)", " ", tweet).split())


def get_tweet_sentiment(tweet):
    ''' 
    Utility function to classify sentiment of passed tweet 
    using textblob's sentiment method 
    '''
    # create TextBlob object of passed tweet text
    analysis = TextBlob(clean_tweet(tweet))
    # set sentiment
    if analysis.sentiment.polarity > .4:
        return 'positive'
    elif analysis.sentiment.polarity < -.4:
        return 'negative'
    else:
        return 'neutral'


useArgName = False
useOutname = False
outname = "tweets.json"
for argument in sys.argv:
    if useOutname:
        useOutname = False
        outname = argument
    elif argument == "--outname":
        useOutname = True
    elif argument == "--sources":
        useArgName = True
    elif useArgName:
        list_name, source_name, lean = argument.split(",")
        tweet_list = t.lists.show(
            slug=list_name, owner_screen_name=source_name)
        tweet_iter = t.lists.statuses(list_id=tweet_list["id"], count=200)
        for repeat in range(0, 200):
            with open(outname, "a") as file:
                start = time()
                last_id = 0
                for tweet in tweet_iter:
                    if "created_at" in tweet:
                        last_id = tweet["id"]
                        tweet["sentiment"] = get_tweet_sentiment(tweet["text"])
                        tweet["lean"] = lean
                        reduced_tweet = {key: tweet[key]
                                         for key in ["id", "text", "sentiment", "lean"]}
                        file.write(dumps(reduced_tweet) + "\n")
                    # if time() - start > 600:
                    #     break
                    # else:
                    print("read some tweet at ", str(time()),
                          "| elapsed time: ", str(time() - start))
                if last_id == 0:
                    print("ran out of tweets")
                    break
                tweet_iter = t.lists.statuses(
                    list_id=tweet_list["id"], count=200, max_id=last_id)
