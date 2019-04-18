package com.davidmccoy.solution;

import java.io.BufferedReader;
import java.io.FileInputStream;
import java.io.FileReader;
import java.util.Map;
import java.util.HashMap;

import weka.classifiers.Classifier;
import weka.core.Instances;
import weka.core.SerializationHelper;
import weka.filters.Filter;
import weka.filters.unsupervised.attribute.Remove;

import com.google.gson.*;

/**
 * The modeler
 */
public final class App {
    private App() {
    }

    public static void classify(String dataFile, String modelFile, String tweetsFile) throws Exception {
        Classifier cls = (Classifier) SerializationHelper.read(new FileInputStream(modelFile));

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

        Instances inst = new Instances(new BufferedReader(new FileReader(dataFile)));
        inst.setClassIndex(inst.numAttributes() - 1);

        Remove remove = new Remove();
        remove.setAttributeIndicesArray(new int[] { 0 });
        remove.setInvertSelection(false);
        remove.setInputFormat(inst);

        Instances filteredInst = Filter.useFilter(inst, remove);

        System.out.println("[");
        for (int j = 0; j < filteredInst.size(); j++) {
            int classifiedId = (int) cls.classifyInstance(filteredInst.get(j));
            double[] confidences = cls.distributionForInstance(filteredInst.get(j));
            double confidence = confidences[classifiedId];
            String className = inst.classAttribute().value(classifiedId);
            JsonObject tweet = new JsonObject();
            String id = inst.get(j).stringValue(0);
            tweet.addProperty("id", id);
            tweet.addProperty("class", className);
            String text = tweets.get(inst.get(j).stringValue(0));
            tweet.addProperty("text", text);
            tweet.addProperty("confidence", Double.toString(confidence));
            String endingComma = "";
            if (j< filteredInst.size()-1) {
                endingComma = ",";
            }
            System.out.println(tweet.toString()+endingComma);
        }
        System.out.println("]");
    }

    /**
     * Says hello to the world.
     * 
     * @param args The arguments of the program.
     */
    public static void main(String[] args) {
        String dataFile = "tweets.arff";
        String modelFile = "tweets_java_SMO.model";
        String tweetFile = "tweets.json";
        boolean getDataFile = false;
        boolean getModelFile = false;
        boolean getTweetFile = false;
        for (String arg : args) {
            if (arg.compareTo("--dataFile") == 0) {
                getDataFile = true;
            } else if (arg.compareTo("--modelFile") == 0) {
                getModelFile = true;
            } else if (arg.compareTo("--tweetFile") == 0) {
                getTweetFile = true;
            } else if (getDataFile) {
                dataFile = arg;
                getDataFile = false;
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
            classify(dataFile, modelFile, tweetFile);
        } catch (Exception e) {
            System.out.println(e);
            System.out.println("The model builder threw an exception");
        }
    }
}
