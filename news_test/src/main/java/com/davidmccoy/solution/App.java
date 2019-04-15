package com.davidmccoy.solution;

import java.io.BufferedReader;
import java.io.FileReader;
import java.io.PrintWriter;
import java.util.List;
import java.util.Random;
import java.util.ArrayList;
import java.io.InputStreamReader;

import weka.classifiers.Classifier;
import weka.classifiers.Evaluation;
import weka.classifiers.functions.SMO;
import weka.core.Instance;
import weka.core.Instances;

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
        cls.buildClassifier(inst);

        // serialize model
        weka.core.SerializationHelper.write(modelFile, cls);
    }

    public static void classify(String trainFile, String testFile, String modelFile) throws Exception {
        // deserialize model
        Classifier cls = (Classifier) weka.core.SerializationHelper.read(modelFile);
        // train
        Instances train = new Instances(new BufferedReader(new FileReader(trainFile)));
        train.setClassIndex(train.numAttributes() - 1);

        // Evaluate using test file
        // // test
        // Instances test = new Instances(new BufferedReader(new FileReader(testFile)));
        // test.setClassIndex(test.numAttributes() - 1);
        // // evaluate classifier and print some statistics
        // Evaluation eval = new Evaluation(train);
        // eval.evaluateModel(cls, test);

        // Evalutate using cross validation
        Random rand = new Random();
        int folds = 10;
        Instances randData = new Instances(train);
        randData.randomize(rand);
        for (int n = 0; n < folds; n++) {
            Instances data = randData.trainCV(folds, n, rand);
            Instances test = randData.testCV(folds, n);
            Evaluation eval = new Evaluation(data);
            eval.evaluateModel(cls, test);
            System.out.println(String.format(
                    "True positives: %.0f\tFalse positives: %.0f\tTrue negatives: %.0f\tFalse negatives: %.0f",
                    eval.numTruePositives(0), eval.numFalsePositives(0), eval.numTrueNegatives(0),
                    eval.numFalseNegatives(0)));
            System.out.println(String.format("Precision: %.3f\tRecall: %.3f\tF1-score: %.3f", eval.precision(0),
                    eval.recall(0), eval.fMeasure(0)));
        }

        // System.out.println(String.format("True positives: %.0f\tFalse positives:
        // %.0f\tTrue negatives: %.0f\tFalse negatives: %.0f",
        // eval.numTruePositives(0),
        // eval.numFalsePositives(0),
        // eval.numTrueNegatives(0),
        // eval.numFalseNegatives(0)));
        // System.out.println(String.format("Precision: %.3f\tRecall: %.3f\tF1-score:
        // %.3f",
        // eval.precision(0),
        // eval.recall(0),
        // eval.fMeasure(0)));
    }

    /**
     * Says hello to the world.
     * 
     * @param args The arguments of the program.
     */
    public static void main(String[] args) {
        // try {
        //     Process process = Runtime.getRuntime().exec("venv/bin/python3 dta.py");

        //     int success = process.waitFor();
        //     if (success != 0) {
        //         throw new Exception("RIP my program");
        //     }
        // } catch (Exception e) {
        //     System.out.println("Python script went kaboom");
        // }
        try {
            buildClassifier("round_2_tweets_alt.arff",
                    "round_2_tweets_alt_java_SMO.model");
            classify("round_2_tweets_alt.arff", "round_2_tweets_alt.arff",
                    "round_2_tweets_alt_java_SMO.model");
        } catch (Exception e) {
            System.out.println(e);
            System.out.println("Damn, Daniel");
        }
    }
}
