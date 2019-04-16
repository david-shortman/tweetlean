package com.davidmccoy.solution;

import java.io.BufferedReader;
import java.io.FileReader;
import java.util.Map;
import java.util.Random;
import java.util.Arrays;
import java.util.HashMap;

import weka.classifiers.Classifier;
import weka.classifiers.Evaluation;
import weka.classifiers.functions.SMO;
import weka.core.Instances;
import weka.filters.Filter;
import weka.filters.unsupervised.attribute.Remove;

import com.google.gson.*;

/**
 * The modeler
 */
public final class App {
    private App() {
    }

    public static void buildClassifier(String trainFile, String modelFile) throws Exception {
        // Create SMO model
        Classifier cls = new SMO();

        // Set index of class
        Instances inst = new Instances(new BufferedReader(new FileReader(trainFile)));
        inst.setClassIndex(inst.numAttributes() - 1);

        // Remove the id_str attribute for training purposes
        Remove remove = new Remove();
        remove.setAttributeIndicesArray(new int[] { 0 });
        remove.setInvertSelection(false);
        remove.setInputFormat(inst);

        Instances filtered = Filter.useFilter(inst, remove);

        cls.buildClassifier(filtered);

        weka.core.SerializationHelper.write(modelFile, cls);
    }

    public static void classify(String trainFile, String tweetsFile) throws Exception {
        Instances train = new Instances(new BufferedReader(new FileReader(trainFile)));
        train.setClassIndex(train.numAttributes() - 1);

        Map<String, String> tweets = new HashMap<String, String>();

        try (BufferedReader br = new BufferedReader(new FileReader(tweetsFile))) {
            String line;
            while ((line = br.readLine()) != null) {
                JsonElement jelement = new JsonParser().parse(line);
                JsonObject jobject = jelement.getAsJsonObject();
                String tweetId = jobject.get("id").getAsString();
                String tweetText = jobject.get("text").getAsString();
                tweets.put(tweetId, tweetText);
            }
        }

        Classifier crossClassifier = new SMO();

        Remove remove = new Remove();
        remove.setAttributeIndicesArray(new int[] { 0 });
        remove.setInvertSelection(false);
        remove.setInputFormat(train);

        Instances filteredTrain = Filter.useFilter(train, remove);

        Evaluation crossEval = new Evaluation(filteredTrain);
        crossEval.crossValidateModel(crossClassifier, filteredTrain, 10, new Random(1));
        System.out.println("Estimated accuracy: " + Double.toString(crossEval.pctCorrect()));

        // Evalutate using cross validation
        Random rand = new Random();
        int folds = 10;
        Instances randData = new Instances(train);
        randData.randomize(rand);
        for (int n = 0; n < folds; n++) {
            Instances data = randData.trainCV(folds, n, rand);
            Instances test = randData.testCV(folds, n);

            Instances filteredData = Filter.useFilter(data, remove);
            Instances filteredTest = Filter.useFilter(test, remove);

            Classifier miniCls = new SMO();
            miniCls.buildClassifier(filteredData);

            Evaluation eval = new Evaluation(filteredData);
            eval.evaluateModel(miniCls, filteredTest);

            System.out.println(String.format(
                    "True positives: %.0f\tFalse positives: %.0f\tTrue negatives: %.0f\tFalse negatives: %.0f",
                    eval.numTruePositives(0), eval.numFalsePositives(0), eval.numTrueNegatives(0),
                    eval.numFalseNegatives(0)));
            System.out.println(String.format("Precision: %.3f\tRecall: %.3f\tF1-score: %.3f", eval.precision(0),
                    eval.recall(0), eval.fMeasure(0)));

            for (int j = 0; j < test.size(); j++) {
                int classifiedId = (int) miniCls.classifyInstance(filteredTest.get(j));
                String className = test.classAttribute().value(classifiedId);
                if (className.compareTo("irrelevant") != 0) {
                    System.out.println(String.format("%s\t%s", test.get(j).stringValue(0), className));
                    System.out.println(tweets.get(test.get(j).stringValue(0)));
                }
            }
        }
    }

    /**
     * Says hello to the world.
     * 
     * @param args The arguments of the program.
     */
    public static void main(String[] args) {
        String trainFile = "tweets.arff";
        String modelFile = "tweets_java_SMO.model";
        String tweetFile = "tweets.json";
        boolean getTrainFile = false;
        boolean getModelFile = false;
        boolean getTweetFile = false;
        for (String arg : args) {
            if (arg.compareTo("--trainFile") == 0) {
                getTrainFile = true;
            } else if (arg.compareTo("--modelFile") == 0) {
                getModelFile = true;
            } else if (arg.compareTo("--tweetFile") == 0) {
                getTweetFile = true;
            } else if (getTrainFile) {
                trainFile = arg;
                getTrainFile = false;
            } else if (getModelFile) {
                modelFile = arg;
                getModelFile = false;
            } else if (getTweetFile) {
                tweetFile = arg;
                getTweetFile = false;
            }
        }
        ;
        try {
            buildClassifier(trainFile, modelFile);
            classify(trainFile, tweetFile);
        } catch (Exception e) {
            System.out.println(e);
            System.out.println("The model builder threw an exception");
        }
    }
}
