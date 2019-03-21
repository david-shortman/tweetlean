from twitter import TwitterStream, OAuth, TwitterResponse, Twitter
import config 
from json import dumps
from time import time 

auth = OAuth(config.access_key,
             config.access_secret,
             config.consumer_key,
             config.consumer_secret)
t = Twitter(auth = auth, secure = True)

fox_news_list = t.lists.show(slug="all-fox-news", owner_screen_name="foxnews")
print(fox_news_list)

tweet_iter = t.lists.statuses(list_id=fox_news_list["id"], count=30)

file = open("foxnews_test.json", "w")

start = time()
for tweet in tweet_iter:
    if "created_at" in tweet:
        file.write(dumps(tweet) + "\n")
    if time() - start > 600:
        break
    else:
        print("read some tweet at ", str(time()), "| elapsed time: ", str(time() - start))