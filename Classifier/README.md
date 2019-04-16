To run the project:

1. The project requires Java 8 and Maven to be installed.
    1a. You can confirm you have Maven installed by running
        mvn -version
2. Install the dependencies for the project by running 
    mvn install
3. Run the project with the following command:
    mvn exec:java -Dexec.mainClass="com.davidmccoy.solution.App" -q > report.txt
4. The report will be found in report.txt