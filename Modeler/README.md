# Modeler

The modeler is split into two components: a Python script which generates a .arff file, and a Java program which produces a model from the given .arff data.

## Prepare your environment

Create a virtual environment using `virtualenv env` and then activate that environment using `source venv/bin/activate`

Install the requirements for the script by running `pip install -r requirements.txt`

The project requires Java 8 and Maven to be installed.
* You can confirm you have Maven installed by running `mvn -version`
Install the dependencies for the project by running `mvn install`


## Running the Python script

Run the Python script with the following command:

```
python3 dta.py --sentiment <SENTIMENT_TOLERANCE> --subjectivity <SUBJECTIVITY_TOLERANCE> --outname <PATH_TO_TRAIN_FILE> --source <PATH_TO_TWEETS>
```
SENTIMENT_TOLERANCE has the following values: softSentiment, mediumSentiment, harshSentiment

SUBJECTIVITY_TOLERANCE has the following values: softSubjectivity, mediumSubjectivity, harshSubjectivity

The PATH_TO_TRAIN_FILE is where the .arff file will be written.

The PATH_TO_TWEETS is the path to the .json file containing the tweets.

Example command:
```
python3 dta.py --sentiment mediumSentiment --subjectivity mediumSubjectivity --outname 'tweet_vectors.arff' --source '../Trials/Round 3/round_3_tweets_alt.json'
```

## Running the Java program

Run the project with the following command:
```
mvn exec:java -Dexec.mainClass="com.davidmccoy.solution.App" -Dexec.args="--trainFile <PATH_TO_TRAIN_FILE> --modelFile <PATH_TO_MODEL_FILE> --tweetFile <PATH_TO_TWEETS>" -q > <PATH_TO_REPORT>
```

The PATH_TO_TRAIN_FILE is the path to the .arff file.

The PATH_TO_MODEL_FILE is where the .model file will be written.

THe PATH_TO_TWEETS is the path to the .json file containing tweets.

PATH_TO_REPORT is where the .txt report file will be written.

Example command:

`mvn exec:java -Dexec.mainClass="com.davidmccoy.solution.App" -Dexec.args="--trainFile 'tweet_vectors.arff' --modelFile 'sampleModel_SMO.model' --tweetFile 'tweets.json'" -q > sample_report.txt`

## Output

The output is a model file and the report which gives the results of running cross-validation on the input data.
