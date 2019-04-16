package com.davidmccoy.solution;

import java.io.BufferedReader;
import java.io.FileReader;
import java.io.PrintWriter;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.ArrayList;
import java.util.Dictionary;
import java.util.HashMap;
import java.io.InputStreamReader;

import weka.classifiers.Classifier;
import weka.classifiers.Evaluation;
import weka.classifiers.functions.SMO;
import weka.core.Instance;
import weka.core.Instances;
import weka.filters.Filter;
import weka.filters.unsupervised.attribute.Normalize;
import weka.filters.unsupervised.attribute.Remove;

import com.google.gson.*;

/**
 * Hello world!
 */
public final class App {
    private App() {
    }

    public static void buildClassifier(String trainFile, String modelFile) throws Exception {
        // create J48
        Classifier cls = new SMO();

        // train
        Instances inst = new Instances(new BufferedReader(new FileReader(trainFile)));
        inst.setClassIndex(inst.numAttributes() - 1);

        Remove remove = new Remove();
        remove.setAttributeIndicesArray(new int[] { 0 });
        remove.setInvertSelection(false);
        remove.setInputFormat(inst);

        Instances filtered = Filter.useFilter(inst, remove);

        cls.buildClassifier(filtered);

        // serialize model
        weka.core.SerializationHelper.write(modelFile, cls);
    }

    public static void classify(String trainFile, String testFile, String modelFile) throws Exception {
        // deserialize model
        Classifier cls = (Classifier) weka.core.SerializationHelper.read(modelFile);
        // train
        Instances train = new Instances(new BufferedReader(new FileReader(trainFile)));
        train.setClassIndex(train.numAttributes() - 1);

        Map<String, String> tweets = new HashMap<String, String>();

        int lineCount = 0;

        try (BufferedReader br = new BufferedReader(new FileReader("round_3_tweets_alt.json"))) {
            String line;
            while ((line = br.readLine()) != null) {
                JsonElement jelement = new JsonParser().parse(line);
                JsonObject jobject = jelement.getAsJsonObject();
                String tweetId = jobject.get("id").getAsString();
                String tweetText = jobject.get("text").getAsString();
                tweets.put(tweetId, tweetText);
                boolean containsTweet = tweets.containsKey(tweetId);
                if (!containsTweet || tweetText == null) {
                    break;
                }
                lineCount++;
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
        // try {
        // Process process = Runtime.getRuntime().exec("venv/bin/python3 dta.py");

        // int success = process.waitFor();
        // if (success != 0) {
        // throw new Exception("RIP my program");
        // }
        // } catch (Exception e) {
        // System.out.println("Python script went kaboom");
        // }
        try {
            buildClassifier("round_3_tweets_alt_a.arff", "round_3_tweets_alt_a_java_SMO.model");
            classify("round_3_tweets_alt_a.arff", "round_3_tweets_alt_a.arff", "round_3_tweets_alt_a_java_SMO.model");
        } catch (Exception e) {
            System.out.println(e);
            System.out.println("Damn, Daniel");
        }
    }
}
