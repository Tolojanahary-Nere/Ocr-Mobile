import React, { useState, useEffect } from 'react';
import { View, Text, Image, Button, ScrollView, StyleSheet, Alert, Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Picker } from '@react-native-picker/picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';

const App = () => {
  const [image, setImage] = useState(null);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [selectedFormat, setSelectedFormat] = useState('csv');

  useEffect(() => {
    (async () => {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission required', 'Please grant camera roll permissions to pick images.');
      }
      fetchHistory();
    })();
  }, []);

  // 📌 Sélectionner une image
  const pickImage = async () => {
    let result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri; // ✅ nouveau format Expo
      setImage(uri);
      uploadImage(uri);
    }
  };

  // 📌 Upload image vers FastAPI
  const uploadImage = async (uri) => {
    const formData = new FormData();
    formData.append('image', {
      uri,
      type: 'image/jpeg',
      name: 'photo.jpg',
    });

    try {
      const response = await fetch('http://192.168.2.247:8000/ocr/', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText);
      }

      const data = await response.json();
      setResult(data);
      fetchHistory();
    } catch (error) {
      Alert.alert('Error', `Failed to upload image: ${error.message}`);
    }
  };

  // 📌 Récupérer historique OCR
  const fetchHistory = async () => {
    try {
      const response = await fetch('http://192.168.2.247:8000/history/');
      if (!response.ok) throw new Error('Fetch failed');
      const data = await response.json();
      setHistory(data);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch history. Check backend connection.');
    }
  };

  // 📌 Exporter données OCR (web + mobile)
  const exportData = async () => {
    try {
      const response = await fetch(`http://192.168.2.247:8000/export/${selectedFormat}`);
      if (!response.ok) throw new Error('Export failed');

      if (Platform.OS === 'web') {
        // ✅ Export Web
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ocr_results.${selectedFormat}`;
        a.click();
      } else {
        // ✅ Export Mobile (Android/iOS)
        const blob = await response.blob();
        const reader = new FileReader();

        reader.onload = async () => {
          const base64Data = reader.result.split(',')[1];
          const fileUri = FileSystem.documentDirectory + `ocr_results.${selectedFormat}`;

          await FileSystem.writeAsStringAsync(fileUri, base64Data, {
            encoding: FileSystem.EncodingType.Base64,
          });

          if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(fileUri);
          } else {
            Alert.alert('Saved', `File saved to: ${fileUri}`);
          }
        };

        reader.readAsDataURL(blob);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to export data. Check backend connection.');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>OCR App</Text>
      </View>
      <View style={styles.content}>
        <Button title="Pick an Image" onPress={pickImage} color="#6200EE" />
        {image && <Image source={{ uri: image }} style={styles.image} />}
        {result && (
          <View style={styles.result}>
            <Text style={styles.resultText}>ID: {result.id}</Text>
            <Text style={styles.resultText}>Filename: {result.filename}</Text>
            <Text style={styles.resultText}>Text: {result.text}</Text>
          </View>
        )}
        <View style={styles.history}>
          <Text style={styles.subtitle}>History</Text>
          {history.map((item) => (
            <View key={item.id} style={styles.historyItem}>
              <Text>{item.filename} - {item.text.substring(0, 20)}...</Text>
            </View>
          ))}
        </View>
        <View style={styles.export}>
          <Picker
            selectedValue={selectedFormat}
            onValueChange={(itemValue) => setSelectedFormat(itemValue)}
            style={styles.picker}
          >
            <Picker.Item label="CSV" value="csv" />
            <Picker.Item label="JSON" value="json" />
            <Picker.Item label="PDF" value="pdf" />
          </Picker>
          <Button title="Export" onPress={exportData} color="#6200EE" />
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  header: { padding: 20, backgroundColor: '#6200EE', alignItems: 'center' },
  title: { color: '#fff', fontSize: 24, fontWeight: 'bold' },
  content: { padding: 20 },
  image: { width: '100%', height: 200, marginVertical: 10 },
  result: { marginVertical: 10, padding: 10, backgroundColor: '#fff', borderRadius: 8 },
  resultText: { fontSize: 16 },
  history: { marginVertical: 10 },
  subtitle: { fontSize: 18, fontWeight: 'bold', marginBottom: 10 },
  historyItem: { padding: 10, backgroundColor: '#fff', borderRadius: 8, marginBottom: 5 },
  export: { marginVertical: 10 },
  picker: { height: 50, width: '100%', backgroundColor: '#fff', borderRadius: 8 },
});

export default App;
