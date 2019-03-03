To run the project, unzip project3.zip

1. Create a virtual environment for Python using the command
    virtualenv -p python3 venv
2. Activate the virtual environment using the command
    source venv/bin/activate
3. Install gensim in the virtual environment using the command
    pip install --upgrade gensim
4. The project requires Java 8 and Maven to be installed.
    2a. You can confirm you have Maven installed by running
        mvn -version
5. Install the dependencies for the project by running 
    mvn install
6. Run the project with the following command:
    mvn exec:java -Dexec.mainClass="com.davidmccoy.solution.App" -q > report.txt
7. The report will be found in report.txt