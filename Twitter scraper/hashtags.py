from json import loads
from collections import Counter
hashtags = Counter()
def processTweet(tweet):
    if "entities" in tweet and "hashtags" in tweet["entities"]:
            for hashtag in tweet["entities"]["hashtags"]:
                hashtags[hashtag["text"]] += 1
    return tweet
with open("tweets.json", "r") as file:
    first_timestamp = processTweet(loads(file.readline()))["created_at"]
    last_timestamp= first_timestamp
    for line in file:
        last_timestamp = processTweet(loads(line))["created_at"]
print(first_timestamp, "\t", last_timestamp)
for hashtag, count in hashtags.most_common(10):
    print(hashtag, "\t", count)