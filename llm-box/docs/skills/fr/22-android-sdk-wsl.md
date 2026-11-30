---
name: android-sdk-wsl
description: Installer le SDK Android dans WSL, compiler avec Gradle, installer via adb. À charger pour Android, APK, Gradle, adb.
---

Objectif : Compiler une application Android dans WSL et l’installer sur un appareil ou un émulateur. Chargez d’abord le skill bases-wsl et suivez ses règles (scripts, root au lieu de sudo, répertoire personnel Linux).

Voie (variante la plus robuste)
La compilation se fait dans WSL. L’appareil ou l’émulateur tournent sous WINDOWS, l’installation se fait avec l’adb de Windows. Vous copiez l’APK terminé dans le workspace. Un émulateur dans WSL n’est que le dernier recours (étape 5).

1. Vérifier (un script) : java -version; ls -l /dev/kvm; echo $ANDROID_HOME; df -h ~; free -h. Lire dans le projet compileSdk et targetSdk (build.gradle ou build.gradle.kts), gradle/wrapper/gradle-wrapper.properties et la version du plugin Android Gradle. On en déduit le JDK (en général 17), la plateforme SDK et les build-tools. Ne rien deviner.

2. Installer
   - En root (wsl -u root) : apt-get update; apt-get install -y openjdk-17-jdk-headless unzip curl ca-certificates rsync
   - À partir d’ici en utilisateur normal (le SDK n’appartient pas à root).
   - Outils en ligne de commande : récupérer l’adresse actuelle avec web_search/fetch_url sur developer.android.com/studio (section « Command line tools only »). Le numéro de version dans le nom du fichier change : ne l’inventez pas.
     export ANDROID_HOME=$HOME/Android/Sdk
     mkdir -p $ANDROID_HOME/cmdline-tools && cd /tmp && curl -fL -o clt.zip "ADRESSE"
     unzip -q -o clt.zip -d $ANDROID_HOME/cmdline-tools
     rm -rf $ANDROID_HOME/cmdline-tools/latest && mv $ANDROID_HOME/cmdline-tools/cmdline-tools $ANDROID_HOME/cmdline-tools/latest
     Le dossier DOIT s’appeler cmdline-tools/latest, sinon sdkmanager ne trouve pas le SDK.
   - Licences : demander d’abord avec ask_user si l’utilisateur accepte les licences du SDK Android. Seulement si « Oui » : yes | $ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager --licenses
   - Paquets (NN tiré du projet) : sdkmanager "platform-tools" "platforms;android-NN" "build-tools;NN.0.0". Afficher le choix : sdkmanager --list | grep -E "platforms;|build-tools;" | head -30
   - De façon permanente dans ~/.profile, seulement si absent (grep -q) :
     export JAVA_HOME=$(dirname $(dirname $(readlink -f $(which javac))))
     export ANDROID_HOME=$HOME/Android/Sdk
     export PATH=$PATH:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools

3. Compiler le projet
   - Le copier dans le répertoire personnel Linux (Gradle est très lent sur /mnt/c) : rsync -a --exclude build --exclude .gradle --exclude node_modules /mnt/c/.../NAME/ ~/work/NAME/
   - local.properties dans le projet Linux : sdk.dir=/home/NAME/Android/Sdk (chemin Linux ; le fichier Windows pointe vers C:\ et ne convient pas ici).
   - sed -i 's/\r$//' gradlew && chmod +x gradlew (CRLF et droits manquants sont l’erreur de démarrage la plus fréquente).
   - ./gradlew assembleDebug --console=plain > build.log 2>&1 avec timeout 1800. La première exécution télécharge Gradle et les dépendances et dure des minutes. Lire ensuite la fin de build.log, en cas d’erreur chercher « What went wrong ».
   - Résultat : app/build/outputs/apk/debug/*.apk. Le copier dans le workspace avec cp.
   - Capacitor, Cordova, React Native : d’abord npm install ou npx cap sync dans le projet (skill node-npm), puis compiler dans le dossier android/.

4. Installer et lancer (sous Windows, sans WSL)
   - check_tool adb. S’il manque : install_tool winget Google.PlatformTools (sinon winget search platform-tools).
   - adb devices : l’appareil doit afficher « device ». « unauthorized » : l’utilisateur confirme sur le téléphone. Le débogage USB doit être activé.
   - adb install -r chemin\app-debug.apk. Lancer : adb shell monkey -p NOMDUPAQUET -c android.intent.category.LAUNCHER 1. Journal : adb logcat -d -t 200 (toujours avec -d, sinon cela tourne sans fin).
   - Sans fil : adb pair IP:PORT CODE (le téléphone affiche le code sous « Débogage sans fil »), puis adb connect IP:PORT.
   - Ne jamais mélanger deux versions d’adb comme serveurs (Windows et WSL) : elles arrêtent mutuellement leur serveur (« adb server version doesn't match »). Utiliser seulement l’adb de Windows, ou adb.exe depuis WSL.

5. Émulateur dans WSL (seulement si nécessaire)
   - Condition : /dev/kvm existe (WSL2 avec virtualisation imbriquée). Sinon il est inutilisablement lent : prenez l’émulateur sous Windows (Android Studio, Device Manager).
   - sdkmanager "emulator" "system-images;android-NN;google_apis;x86_64"; avdmanager create avd -n test -k "system-images;android-NN;google_apis;x86_64"
   - nohup emulator -avd test -no-window -no-audio -no-snapshot -gpu swiftshader_indirect > emu.log 2>&1 &
   - Vérifier le démarrage par de courts appels : adb shell getprop sys.boot_completed (1 = terminé). Les processus en arrière-plan peuvent s’arrêter dès qu’aucune session WSL n’est ouverte : si l’émulateur disparaît, prenez la voie Windows.

6. Aide-mémoire des erreurs
- « JAVA_HOME is not set » ou « Unsupported class file major version » : JDK incorrect ou manquant. Adapter JAVA_HOME à la version exigée par le projet.
- « SDK location not found » : local.properties manquant ou pointant mal.
- « licences have not been accepted » : étape des licences (avec l’accord de l’utilisateur).
- « bad interpreter ^M » ou « Permission denied » pour gradlew : voir l’étape 3.
- « Killed » ou OutOfMemory : .wslconfig (skill bases-wsl) et dans gradle.properties org.gradle.jvmargs=-Xmx3g.
- « No space left » : df -h ~. Ne vider des dossiers comme ~/.gradle qu’après confirmation.

Pour finir : Indiquez le chemin de l’APK, le nom du paquet et si l’installation a signalé « Success ».
