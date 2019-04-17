# Classifier

The classifier is split into two components: a Python script which generates a .arff file, and a Java program which produces a .json file of the classified tweets.

## Prepare your environment

Create a virtual environment using `virtualenv env` and then activate that environment using `source venv/bin/activate`

Install the requirements for the script by running `pip install -r requirements.txt`

The project requires Java 8 and Maven to be installed.
* You can confirm you have Maven installed by running `mvn -version`
Install the dependencies for the project by running `mvn install`


## Running the Python script

Run the Python script with the following command:

```
python3 dta.py --outname <PATH_TO_TRAIN_FILE> --source <PATH_TO_TWEETS>
```
The PATH_TO_TRAIN_FILE is where the .arff file will be written.

The PATH_TO_TWEETS is the path to the .json file containing the tweets.

Example command:
```
python3 dta.py --outname 'tweet_vectors.arff' --source '../Trials/Round 3/round_3_tweets_alt.json'
```

## Running the Java program

Run the project with the following command:
```
mvn exec:java -Dexec.mainClass="com.davidmccoy.solution.App" -Dexec.args="--trainFile <PATH_TO_TRAIN_FILE> --modelFile <PATH_TO_MODEL_FILE> --tweetFile <PATH_TO_TWEETS>" -q > <PATH_TO_REPORT>
```

The PATH_TO_TRAIN_FILE is the path to the .arff file.

The PATH_TO_MODEL_FILE is the path to the .model file.

THe PATH_TO_TWEETS is the path to the .json file containing tweets.

PATH_TO_REPORT is where the .txt report file will be written.

Example command:

`mvn exec:java -Dexec.mainClass="com.davidmccoy.solution.App" -Dexec.args="--dataFile '../Trials/Round 3/round_3_tweets_alt.arff' --modelFile '../Modeler/slate_SMO.model' --tweetFile '../Trials/Round 3/round_3_tweets_alt.json'" -q > sample_report.txt`

## Output

The output is a report of tweets with their labels.
