export const sampleIncidents = [
  { _id: 'FW-261108-001', incidentId: 'FW-261108-001', latitude: 30.72, longitude: 76.78, state: 'Punjab', district: 'Patiala', village: 'Samana', detectionDate: '2026-11-08T10:42:00Z', confidenceScore: 96, severity: 'High', satelliteSource: 'Sentinel-2 (sample)', description: 'Simulated demonstration incident; not a real satellite observation.', assignedOfficer: 'Amandeep Singh', status: 'Under Investigation' },
  { _id: 'FW-261108-002', incidentId: 'FW-261108-002', latitude: 30.91, longitude: 76.39, state: 'Punjab', district: 'Fatehgarh Sahib', village: 'Amloh', detectionDate: '2026-11-08T09:18:00Z', confidenceScore: 88, severity: 'High', satelliteSource: 'MODIS (sample)', description: 'Simulated demonstration incident; not a real satellite observation.', assignedOfficer: 'Unassigned', status: 'Pending Review' },
  { _id: 'FW-261107-003', incidentId: 'FW-261107-003', latitude: 30.34, longitude: 76.45, state: 'Punjab', district: 'Sangrur', village: 'Bhawanigarh', detectionDate: '2026-11-07T14:26:00Z', confidenceScore: 73, severity: 'Medium', satelliteSource: 'VIIRS (sample)', description: 'Simulated demonstration incident; not a real satellite observation.', assignedOfficer: 'Harpreet Kaur', status: 'Assigned' },
  { _id: 'FW-261107-004', incidentId: 'FW-261107-004', latitude: 31.01, longitude: 75.79, state: 'Punjab', district: 'Ludhiana', village: 'Jagraon', detectionDate: '2026-11-07T11:03:00Z', confidenceScore: 61, severity: 'Low', satelliteSource: 'Sentinel-2 (sample)', description: 'Simulated demonstration incident; not a real satellite observation.', assignedOfficer: 'Unassigned', status: 'Detected' },
  { _id: 'FW-261106-005', incidentId: 'FW-261106-005', latitude: 30.55, longitude: 75.87, state: 'Punjab', district: 'Moga', village: 'Bagha Purana', detectionDate: '2026-11-06T16:50:00Z', confidenceScore: 92, severity: 'High', satelliteSource: 'VIIRS (sample)', description: 'Simulated demonstration incident; not a real satellite observation.', assignedOfficer: 'Gurpreet Gill', status: 'Verified' },
  { _id: 'FW-261106-006', incidentId: 'FW-261106-006', latitude: 30.12, longitude: 75.84, state: 'Punjab', district: 'Bathinda', village: 'Rampura Phul', detectionDate: '2026-11-06T08:12:00Z', confidenceScore: 49, severity: 'Low', satelliteSource: 'MODIS (sample)', description: 'Simulated demonstration incident; not a real satellite observation.', assignedOfficer: 'Jaspreet Brar', status: 'False Alarm' },
]

export const dailyData = [
  { day: 'Nov 02', incidents: 31 }, { day: 'Nov 03', incidents: 48 }, { day: 'Nov 04', incidents: 39 },
  { day: 'Nov 05', incidents: 62 }, { day: 'Nov 06', incidents: 54 }, { day: 'Nov 07', incidents: 78 }, { day: 'Nov 08', incidents: 67 },
]
export const districtData = [
  { name: 'Patiala', incidents: 46 }, { name: 'Sangrur', incidents: 38 }, { name: 'Ludhiana', incidents: 32 },
  { name: 'Bathinda', incidents: 26 }, { name: 'Moga', incidents: 21 },
]
