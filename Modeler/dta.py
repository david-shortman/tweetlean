from time import time, sleep
from utils import *
import numpy as np
import gensim
import json
import re
import sys
from threading import Thread

class DeepTextAnalyzer(object):
    def __init__(self, word2vec_model):
        """
        Construct a DeepTextAnalyzer using the input Word2Vec model
        :param word2vec_model: a trained Word2Vec model
        """
        self._model = word2vec_model

    def txt2vectors(self, txt):
        """
        Convert input text into an iterator that returns the corresponding vector representation of each
        word in the text, if it exists in the Word2Vec model
        :param txt: input text
        :param is_html: if True, then extract the text from the input HTML
        :return: iterator of vectors created from the words in the text using the Word2Vec model.
        """
        words = txt2words(txt)
        words = [w for w in words if w in self._model]
        if len(words) != 0:
            for w in words:
                yield self._model[w]

    def txt2avg_vector(self, txt):
        """
        Calculate the average vector representation of the input text
        :param txt: input text
        :param is_html: is the text is a HTML
        :return the average vector of the vector representations of the words in the text  
        """
        vectors = self.txt2vectors(txt)
        vectors_sum = next(vectors, None)
        if vectors_sum is None:
            return None
        count = 1.0
        for v in vectors:
            count += 1
            vectors_sum = np.add(vectors_sum, v)

        # calculate the average vector and replace +infy and -inf with numeric values
        avg_vector = np.nan_to_num(vectors_sum/count)
        return avg_vector


def clean_tweet(tweet):
    '''
    Utility function to clean tweet text by removing links, special characters
    using simple regex statements.
    '''
    return ' '.join(re.sub("(@[A-Za-z0-9]+)|([^0-9A-Za-z \t])|(\\w+:\\/\\/\\S+)", " ", tweet).split())


def load_tweets(fname, sentimentLevel, subjectivityLevel):
    tweets = []
    for line in open(fname):
        tweet = json.loads(line)
        # label = "irrelevant"
        # if tweet["mediumSentiment"] != "neutral":
        #     label = tweet["lean"]
        label = "irrelevant"
        if tweet[sentimentLevel] != "neutral" and tweet[subjectivityLevel] != "objective" and "notre" not in str(tweet["text"]).lower():
            label = tweet["lean"]
        id_str = tweet["id"]
        text = tweet["text"]
        tweets.append([id_str, label, text])
    return tweets


def generate_arff_header(f):
    f.write('@relation Word2VecRelation\n\n')
    f.write('@attribute id_str string\n')
    for i in range(300):
        f.write('@attribute feature%s numeric\n' % i)
    f.write('@attribute class { left, right, irrelevant }\n')
    f.write('\n')


def generate_arff_data(f, tweets, dta):
    f.write('@data\n')
    for id_num, label, text in tweets:
        vector = w2v_vector(dta, clean_tweet(text), label)
        if vector:
            f.write('\'%s\',%s,%s\n' % (id_num,','.join(vector), label))


def w2v_vector(dta, text, label):
    """
    Given a text, generate Word2Vec vector and return it
    :param dta: DeepTextAnalyzer object
    :param text: input text
    :param label: input label
    """
    vector = dta.txt2avg_vector(text)
    if vector is None:
        return
    return [0.0 if v == None else str(v) for v in vector]


if __name__ == '__main__':
    useArgName = False
    useOutname = False
    useSentiment = False
    useSubjectivity = False
    outname = "tweets.arff"
    sentimentLevel = "softSentiment"
    subjectivityLevel = "softSubjectivity"
    for argument in sys.argv:
        if useSentiment:
            useSentiment = False
            sentimentLevel = argument
        elif argument == "--sentiment":
            useSentiment = True
        elif useSubjectivity:
            useSubjectivity = False
            subjectivityLevel = argument
        elif argument == "--subjectivity":
            useSubjectivity = True
        elif useOutname:
            useOutname = False
            outname = argument
        elif argument == "--outname":
            useOutname = True
        elif argument == "--source":
            useArgName = True
        elif useArgName:
            tweetFile = str(argument).replace("'", "")
            outputFile = str(outname).replace("'", "")
            print("Loading word2vec model...")
            model = w2v_load_model('GoogleNews-vectors-negative300.bin')
            print("word2vec model loaded")

            dta = DeepTextAnalyzer(model)
            tweets = load_tweets(tweetFile, sentimentLevel, subjectivityLevel)

            with open(outputFile, 'w') as f:
                # generate the header
                generate_arff_header(f)

                # generate the data part
                generate_arff_data(f, tweets, dta)
            print("Generated ", outputFile, " file")
