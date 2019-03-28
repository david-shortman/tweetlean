from twitter import TwitterStream, OAuth, TwitterResponse, Twitter
import config 
from json import dumps
from time import time 
import sys

auth = OAuth(config.access_key,
             config.access_secret,
             config.consumer_key,
             config.consumer_secret)
t = Twitter(auth = auth, secure = True)

useArgName = False
for argument in sys.argv:
    if argument == "--sources":
        useArgName = True
    elif useArgName:
        fox_news_list = t.lists.show(slug=argument.split(",")[0], owner_screen_name=argument.split(",")[1])
        print(fox_news_list)

        tweet_iter = t.lists.statuses(list_id=fox_news_list["id"], count=200)
        for repeat in range(0,5):
            with open("buzzfeed_journalist_tweets.json", "a") as file:
                start = time()
                last_id = 0
                for tweet in tweet_iter:
                    if "created_at" in tweet:
                        last_id = tweet["id"]
                        file.write(dumps(tweet) + "\n")
                    if time() - start > 600:
                        break
                    else:
                        print("read some tweet at ", str(time()), "| elapsed time: ", str(time() - start))
                tweet_iter = t.lists.statuses(list_id=fox_news_list["id"], count=200, max_id=last_id)