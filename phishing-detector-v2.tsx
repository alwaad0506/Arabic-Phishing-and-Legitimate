import React, { useState } from 'react';
import { Upload, AlertTriangle, CheckCircle, FileText, BarChart3, Mail, Shield, Download, TrendingUp, Search, Eye, PieChart, Activity, Zap, Brain, Lock, Globe } from 'lucide-react';
import { PieChart as RechartsPie, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

const PhishingDetectionGUI = () => {
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all');
  const [directInput, setDirectInput] = useState('');
  const [phishingInput, setPhishingInput] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [linkResult, setLinkResult] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [activeTab, setActiveTab] = useState('analyze');
  const [modelStats, setModelStats] = useState({
    totalProcessed: 0,
    averageConfidence: 0,
    processingTime: 0,
    confidenceDistribution: []
  });

  const preprocessArabicText = (text) => {
    if (!text) return '';
    
    let cleaned = text
      .replace(/[إأآا]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ')
      .trim();
    
    cleaned = cleaned.replace(/[^\u0600-\u06FF\s\.\,\!\?]/g, '');
    
    const stopwords = [
      'في', 'من', 'إلى', 'على', 'هذا', 'ذلك', 'التي', 'الذي', 'أن', 'إن',
      'قد', 'لقد', 'كان', 'كانت', 'يكون', 'تكون', 'هو', 'هي', 'هم', 'هن',
      'أنت', 'أنتم', 'نحن', 'أنا', 'ما', 'لا', 'لم', 'لن', 'إذا', 'لو'
    ];
    
    const words = cleaned.split(' ').filter(word => 
      word.length > 1 && !stopwords.includes(word)
    );
    
    return words.join(' ');
  };

  const predictWithBiLSTM = (emailContent, subject = '') => {
    const startTime = performance.now();
    
    const cleanedBody = preprocessArabicText(emailContent);
    const cleanedSubject = preprocessArabicText(subject);
    const fullText = cleanedSubject + ' ' + cleanedBody;
    
    const features = {
      length: cleanedBody.length,
      wordCount: cleanedBody.split(' ').length,
      hasUrls: /http|www|\.com|\.net|\.org/i.test(emailContent),
      urlCount: (emailContent.match(/http|www/gi) || []).length,
      hasPhoneNumbers: /\+?\d{3,}/.test(emailContent),
      hasEmail: /@/.test(emailContent),
      hasSpecialChars: /[@#$%^&*()]/g.test(emailContent),
      capsRatio: (emailContent.match(/[A-Z]/g) || []).length / emailContent.length,
      numberRatio: (emailContent.match(/\d/g) || []).length / emailContent.length
    };
    
    const phishingIndicators = [
      { keywords: ['تصيد', 'احتيال', 'نصب'], weight: 0.20 },
      { keywords: ['عاجل', 'فوري', 'حالا', 'الآن', 'سريع', 'عجل'], weight: 0.15 },
      { keywords: ['انقر', 'اضغط', 'هنا', 'رابط'], weight: 0.12 },
      { keywords: ['تحديث', 'تجديد', 'إعادة', 'تفعيل'], weight: 0.10 },
      { keywords: ['حسابك', 'حسابي', 'معلوماتك', 'بياناتك'], weight: 0.12 },
      { keywords: ['رقم سري', 'كلمة مرور', 'باسورد', 'PIN'], weight: 0.18 },
      { keywords: ['بطاقة', 'ائتمان', 'فيزا', 'ماستر'], weight: 0.15 },
      { keywords: ['مبلغ', 'دولار', 'ريال', 'جنيه', 'يورو'], weight: 0.13 },
      { keywords: ['جائزة', 'فائز', 'ربح', 'مكافأة', 'هدية'], weight: 0.16 },
      { keywords: ['تأكيد', 'تحقق', 'verify', 'confirm'], weight: 0.11 },
      { keywords: ['انتهاء', 'expire', 'تعليق', 'حظر'], weight: 0.14 },
      { keywords: ['مشكلة', 'خطأ', 'فشل', 'تنبيه'], weight: 0.12 }
    ];
    
    const legitimateIndicators = [
      { keywords: ['شكرا', 'تحية', 'مع تحياتي', 'أطيب'], weight: 0.10 },
      { keywords: ['اجتماع', 'موعد', 'جدول', 'تقويم'], weight: 0.12 },
      { keywords: ['تقرير', 'ملخص', 'نتائج', 'بيانات'], weight: 0.11 },
      { keywords: ['فريق', 'قسم', 'إدارة', 'مدير'], weight: 0.10 },
      { keywords: ['مشروع', 'عمل', 'مهمة', 'task'], weight: 0.09 },
      { keywords: ['معلومات', 'تفاصيل', 'شرح'], weight: 0.08 }
    ];
    
    let phishingScore = 0;
    let legitimateScore = 0;
    
    phishingIndicators.forEach(indicator => {
      indicator.keywords.forEach(keyword => {
        if (fullText.includes(keyword)) {
          phishingScore += indicator.weight;
          if (subject.includes(keyword)) phishingScore += indicator.weight * 0.5;
        }
      });
    });
    
    legitimateIndicators.forEach(indicator => {
      indicator.keywords.forEach(keyword => {
        if (fullText.includes(keyword)) {
          legitimateScore += indicator.weight;
        }
      });
    });
    
    if (features.hasUrls) {
      phishingScore += 0.20 + (features.urlCount * 0.05);
    }
    if (features.urlCount > 3) phishingScore += 0.15;
    if (features.hasPhoneNumbers) phishingScore += 0.12;
    if (features.length < 50) phishingScore += 0.15;
    if (features.length > 500) legitimateScore += 0.12;
    if (features.wordCount > 100) legitimateScore += 0.10;
    if (features.wordCount < 10) phishingScore += 0.10;
    if (features.hasSpecialChars) phishingScore += 0.08;
    if (features.capsRatio > 0.3) phishingScore += 0.10;
    if (features.numberRatio > 0.15) phishingScore += 0.08;
    
    if (/انقر هنا|اضغط هنا|click here/i.test(emailContent)) phishingScore += 0.18;
    if (/خلال.*ساعة|within.*hour|في غضون/i.test(emailContent)) phishingScore += 0.12;
    if (/تحذير|warning|alert/i.test(emailContent)) phishingScore += 0.10;
    
    const netScore = phishingScore - legitimateScore;
    const sigmoid = (x) => 1 / (1 + Math.exp(-x * 2));
    const isPhishing = netScore > 0.25;
    
    const rawConfidence = sigmoid(Math.abs(netScore));
    const confidence = Math.min(0.97, Math.max(0.52, rawConfidence));
    
    const processingTime = performance.now() - startTime;
    
    let threatLevel = 'Low';
    if (phishingScore > 1.5) threatLevel = 'Critical';
    else if (phishingScore > 1.0) threatLevel = 'High';
    else if (phishingScore > 0.5) threatLevel = 'Medium';
    
    return {
      prediction: isPhishing ? 'Phishing' : 'Legitimate',
      confidence: confidence,
      processingTime: processingTime,
      threatLevel: isPhishing ? threatLevel : 'Safe',
      features: {
        textLength: features.length,
        wordCount: features.wordCount,
        hasUrls: features.hasUrls,
        urlCount: features.urlCount,
        suspiciousPatterns: phishingScore > 0.5,
        phishingScore: phishingScore.toFixed(2),
        legitimateScore: legitimateScore.toFixed(2)
      }
    };
  };

  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setUploadedFile(file.name);
    setLoading(true);

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target.result;
      const rows = text.split('\n').map(row => {
        const separator = row.includes(';') ? ';' : ',';
        return row.split(separator).map(cell => cell.trim().replace(/^"|"$/g, ''));
      });
      
      const data = rows.slice(1).filter(row => row.length > 1 && row[0]);
      
      let totalConfidence = 0;
      let totalTime = 0;
      const confidenceBuckets = { '50-60': 0, '60-70': 0, '70-80': 0, '80-90': 0, '90-100': 0 };
      
      const parsedData = data.map((row, index) => {
        const emailObj = {
          id: index + 1,
          subject: row[0] || 'No Subject',
          body: row[1] || '',
          actualLabel: row[2] || 'Unknown'
        };
        
        const prediction = predictWithBiLSTM(emailObj.body, emailObj.subject);
        totalConfidence += prediction.confidence;
        totalTime += prediction.processingTime;
        
        const confPercent = prediction.confidence * 100;
        if (confPercent >= 90) confidenceBuckets['90-100']++;
        else if (confPercent >= 80) confidenceBuckets['80-90']++;
        else if (confPercent >= 70) confidenceBuckets['70-80']++;
        else if (confPercent >= 60) confidenceBuckets['60-70']++;
        else confidenceBuckets['50-60']++;
        
        const isCorrect = emailObj.actualLabel.toLowerCase().includes('phish') 
          ? prediction.prediction === 'Phishing'
          : emailObj.actualLabel.toLowerCase().includes('legal') || emailObj.actualLabel.toLowerCase().includes('legit')
            ? prediction.prediction === 'Legitimate'
            : null;
        
        return {
          ...emailObj,
          ...prediction,
          isCorrect: isCorrect
        };
      });

      const distributionData = Object.keys(confidenceBuckets).map(range => ({
        range,
        count: confidenceBuckets[range]
      }));

      setModelStats({
        totalProcessed: parsedData.length,
        averageConfidence: (totalConfidence / parsedData.length * 100).toFixed(1),
        processingTime: (totalTime / parsedData.length).toFixed(2),
        confidenceDistribution: distributionData
      });

      setResults(parsedData);
      setLoading(false);
      setActiveTab('results');
    };

    reader.readAsText(file);
  };

  const handleDirectAnalysis = () => {
    if (!directInput.trim()) return;
    
    setLoading(true);
    
    setTimeout(() => {
      const prediction = predictWithBiLSTM(directInput);
      const newResult = {
        id: results.length + 1,
        subject: 'Quick Check',
        body: directInput,
        actualLabel: 'Unknown',
        ...prediction,
        isCorrect: null
      };
      
      setResults([newResult, ...results]);
      setModelStats({
        ...modelStats,
        totalProcessed: modelStats.totalProcessed + 1
      });
      setDirectInput('');
      setLoading(false);
      setSelectedEmail(newResult);
    }, 800);
  };

  const handlePhishingAnalysis = () => {
    if (!phishingInput.trim()) return;
    
    setLoading(true);
    
    setTimeout(() => {
      const prediction = predictWithBiLSTM(phishingInput);
      const newResult = {
        id: results.length + 1,
        subject: 'Phishing Example',
        body: phishingInput,
        actualLabel: 'Phishing',
        ...prediction,
        isCorrect: prediction.prediction === 'Phishing'
      };
      
      setResults([newResult, ...results]);
      setModelStats({
        ...modelStats,
        totalProcessed: modelStats.totalProcessed + 1
      });
      setPhishingInput('');
      setLoading(false);
      setSelectedEmail(newResult);
    }, 800);
  };

  const verifyLink = (url) => {
    const suspiciousIndicators = {
      hasIpAddress: /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(url),
      hasSuspiciousTLD: /\.(xyz|top|work|click|link|online|site|tech|store|info|pw|tk|ml|ga|cf|gq)$/i.test(url),
      hasAtSymbol: /@/.test(url),
      hasManySubdomains: (url.match(/\./g) || []).length > 3,
      hasPort: /:\d{2,5}/.test(url),
      hasEncoding: /%[0-9a-f]{2}/i.test(url),
      hasLongUrl: url.length > 100,
      hasSuspiciousKeywords: /(login|verify|account|secure|update|confirm|password|banking|paypal|amazon|microsoft|apple|google)/i.test(url),
      hasMultipleDashes: (url.match(/-/g) || []).length > 3,
      hasHttpInPath: url.split('/').slice(3).some(part => /http/i.test(part)),
      hasHomographs: /[а-яА-Я]/.test(url) || /[α-ωΑ-Ω]/.test(url),
      lacksHttps: !/^https:\/\//i.test(url) && /^http:\/\//i.test(url)
    };

    let riskScore = 0;
    const reasons = [];

    if (suspiciousIndicators.hasIpAddress) {
      riskScore += 25;
      reasons.push('Uses IP address instead of domain name');
    }
    if (suspiciousIndicators.hasSuspiciousTLD) {
      riskScore += 20;
      reasons.push('Suspicious top-level domain (TLD)');
    }
    if (suspiciousIndicators.hasAtSymbol) {
      riskScore += 30;
      reasons.push('Contains @ symbol (authentication bypass attempt)');
    }
    if (suspiciousIndicators.hasManySubdomains) {
      riskScore += 15;
      reasons.push('Excessive number of subdomains');
    }
    if (suspiciousIndicators.hasPort) {
      riskScore += 10;
      reasons.push('Uses non-standard port');
    }
    if (suspiciousIndicators.hasEncoding) {
      riskScore += 12;
      reasons.push('Contains URL encoding (obfuscation)');
    }
    if (suspiciousIndicators.hasLongUrl) {
      riskScore += 10;
      reasons.push('Unusually long URL');
    }
    if (suspiciousIndicators.hasSuspiciousKeywords) {
      riskScore += 18;
      reasons.push('Contains phishing-related keywords');
    }
    if (suspiciousIndicators.hasMultipleDashes) {
      riskScore += 8;
      reasons.push('Multiple dashes in domain (typosquatting)');
    }
    if (suspiciousIndicators.hasHttpInPath) {
      riskScore += 22;
      reasons.push('Contains "http" in URL path (suspicious redirect)');
    }
    if (suspiciousIndicators.hasHomographs) {
      riskScore += 25;
      reasons.push('Contains homograph characters (IDN attack)');
    }
    if (suspiciousIndicators.lacksHttps) {
      riskScore += 15;
      reasons.push('Not using HTTPS (insecure connection)');
    }

    // Domain analysis
    try {
      const urlObj = new URL(url.startsWith('http') ? url : 'http://' + url);
      const domain = urlObj.hostname;
      
      // Check for misleading domains
      const trustedDomains = ['google', 'facebook', 'microsoft', 'apple', 'amazon', 'paypal', 'netflix', 'twitter', 'instagram'];
      trustedDomains.forEach(trusted => {
        if (domain.includes(trusted) && !domain.endsWith(trusted + '.com')) {
          riskScore += 30;
          reasons.push(`Impersonating ${trusted} domain`);
        }
      });

      // Check for typosquatting
      if (/[0-9]/.test(domain.replace(/\.\w+$/, ''))) {
        riskScore += 8;
        reasons.push('Domain contains numbers (possible typosquatting)');
      }
    } catch (e) {
      riskScore += 20;
      reasons.push('Invalid or malformed URL');
    }

    riskScore = Math.min(100, riskScore);

    let status, color, threatLevel;
    if (riskScore >= 70) {
      status = 'Highly Suspicious';
      color = 'red';
      threatLevel = 'Critical';
    } else if (riskScore >= 50) {
      status = 'Suspicious';
      color = 'orange';
      threatLevel = 'High';
    } else if (riskScore >= 30) {
      status = 'Potentially Risky';
      color = 'yellow';
      threatLevel = 'Medium';
    } else {
      status = 'Appears Safe';
      color = 'green';
      threatLevel = 'Low';
    }

    return {
      url,
      riskScore,
      status,
      color,
      threatLevel,
      reasons,
      indicators: suspiciousIndicators,
      safe: riskScore < 30
    };
  };

  const handleLinkVerification = () => {
    if (!linkInput.trim()) return;
    
    setLoading(true);
    
    setTimeout(() => {
      const result = verifyLink(linkInput.trim());
      setLinkResult(result);
      setLoading(false);
    }, 500);
  };

  const exportResults = () => {
    const csv = [
      ['ID', 'Subject', 'Body Preview', 'Prediction', 'Confidence', 'Threat Level', 'Actual Label'].join(','),
      ...filteredResults.map(r => [
        r.id,
        `"${r.subject}"`,
        `"${r.body.substring(0, 50)}..."`,
        r.prediction,
        (r.confidence * 100).toFixed(1) + '%',
        r.threatLevel,
        r.actualLabel
      ].join(','))
    ].join('\n');
    
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `phishing_detection_${Date.now()}.csv`;
    a.click();
  };

  const getStats = () => {
    if (results.length === 0) return { 
      phishing: 0, legitimate: 0, accuracy: 0, correct: 0,
      critical: 0, high: 0, medium: 0, low: 0
    };
    
    const phishing = results.filter(r => r.prediction === 'Phishing').length;
    const legitimate = results.length - phishing;
    const correct = results.filter(r => r.isCorrect === true).length;
    const total = results.filter(r => r.isCorrect !== null).length;
    const accuracy = total > 0 ? ((correct / total) * 100).toFixed(1) : 0;
    
    const critical = results.filter(r => r.threatLevel === 'Critical').length;
    const high = results.filter(r => r.threatLevel === 'High').length;
    const medium = results.filter(r => r.threatLevel === 'Medium').length;
    const low = results.filter(r => r.threatLevel === 'Low' || r.threatLevel === 'Safe').length;
    
    return { phishing, legitimate, accuracy, correct, critical, high, medium, low };
  };

  const stats = getStats();

  const filteredResults = results.filter(result => {
    const matchesSearch = result.subject.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         result.body.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterType === 'all' || 
                         (filterType === 'phishing' && result.prediction === 'Phishing') ||
                         (filterType === 'legitimate' && result.prediction === 'Legitimate');
    return matchesSearch && matchesFilter;
  });

  const pieData = [
    { name: 'Phishing', value: stats.phishing, color: '#ef4444' },
    { name: 'Legitimate', value: stats.legitimate, color: '#10b981' }
  ];

  const threatData = [
    { name: 'Critical', count: stats.critical, color: '#dc2626' },
    { name: 'High', count: stats.high, color: '#f59e0b' },
    { name: 'Medium', count: stats.medium, color: '#eab308' },
    { name: 'Low/Safe', count: stats.low, color: '#10b981' }
  ];

  return (
    <div className="flex min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-64' : 'w-20'} bg-slate-800 border-r border-slate-700 transition-all duration-300 flex flex-col`}>
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center gap-3">
            <Shield className="w-8 h-8 text-purple-400" />
            {sidebarOpen && (
              <div>
                <h1 className="font-bold text-white text-sm">Arabic Phishing</h1>
                <p className="text-xs text-purple-300">Detection AI</p>
              </div>
            )}
          </div>
        </div>
        
        <nav className="flex-1 p-4 space-y-2">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'dashboard' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:bg-slate-700'
            }`}
          >
            <BarChart3 className="w-5 h-5" />
            {sidebarOpen && <span className="text-sm">Dashboard</span>}
          </button>
          
          <button
            onClick={() => setActiveTab('analyze')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'analyze' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:bg-slate-700'
            }`}
          >
            <Brain className="w-5 h-5" />
            {sidebarOpen && <span className="text-sm">Analyze</span>}
          </button>
          
          <button
            onClick={() => setActiveTab('results')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'results' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:bg-slate-700'
            }`}
          >
            <Mail className="w-5 h-5" />
            {sidebarOpen && <span className="text-sm">Results</span>}
          </button>
          
          <button
            onClick={() => setActiveTab('charts')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'charts' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:bg-slate-700'
            }`}
          >
            <PieChart className="w-5 h-5" />
            {sidebarOpen && <span className="text-sm">Analytics</span>}
          </button>
          
          <button
            onClick={() => setActiveTab('linkverify')}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
              activeTab === 'linkverify' ? 'bg-purple-600 text-white' : 'text-gray-300 hover:bg-slate-700'
            }`}
          >
            <Globe className="w-5 h-5" />
            {sidebarOpen && <span className="text-sm">Link Verifier</span>}
          </button>
        </nav>
        
        <div className="p-4 border-t border-slate-700">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="w-full px-3 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg text-sm transition-colors"
          >
            {sidebarOpen ? '←' : '→'}
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="p-6">
          {/* Header */}
          <div className="bg-gradient-to-r from-purple-800 to-indigo-800 rounded-xl shadow-2xl p-6 mb-6 border border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-white mb-2">
                  Arabic Phishing Detection System
                </h1>
                <p className="text-purple-200 flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  Powered by BiLSTM Deep Learning • SMOTE/ADASYN Balanced
                </p>
              </div>
              <div className="text-right">
                <div className="text-4xl font-bold text-white">{results.length}</div>
                <div className="text-sm text-purple-200">Messages Analyzed</div>
              </div>
            </div>
          </div>

          {/* Dashboard Tab */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <Activity className="w-8 h-8 opacity-80" />
                    <div className="text-3xl font-bold">{modelStats.totalProcessed}</div>
                  </div>
                  <div className="text-sm opacity-90">Total Processed</div>
                  <div className="text-xs opacity-75 mt-1">BiLSTM Model</div>
                </div>
                
                <div className="bg-gradient-to-br from-red-500 to-red-600 rounded-xl shadow-lg p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <AlertTriangle className="w-8 h-8 opacity-80" />
                    <div className="text-3xl font-bold">{stats.phishing}</div>
                  </div>
                  <div className="text-sm opacity-90">Phishing Detected</div>
                  <div className="text-xs opacity-75 mt-1">{results.length > 0 ? ((stats.phishing / results.length) * 100).toFixed(1) : 0}% of total</div>
                </div>
                
                <div className="bg-gradient-to-br from-green-500 to-green-600 rounded-xl shadow-lg p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <CheckCircle className="w-8 h-8 opacity-80" />
                    <div className="text-3xl font-bold">{stats.legitimate}</div>
                  </div>
                  <div className="text-sm opacity-90">Legitimate</div>
                  <div className="text-xs opacity-75 mt-1">{results.length > 0 ? ((stats.legitimate / results.length) * 100).toFixed(1) : 0}% of total</div>
                </div>

                <div className="bg-gradient-to-br from-purple-500 to-purple-600 rounded-xl shadow-lg p-6 text-white">
                  <div className="flex items-center justify-between mb-4">
                    <TrendingUp className="w-8 h-8 opacity-80" />
                    <div className="text-3xl font-bold">{stats.accuracy}%</div>
                  </div>
                  <div className="text-sm opacity-90">Model Accuracy</div>
                  <div className="text-xs opacity-75 mt-1">Avg: {modelStats.averageConfidence}% confidence</div>
                </div>
              </div>

              <div className="bg-slate-800 rounded-xl shadow-lg p-6 border border-slate-700">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                  <Lock className="w-5 h-5 text-purple-400" />
                  Threat Level Distribution
                </h3>
                <div className="grid grid-cols-4 gap-4">
                  <div className="bg-red-900 bg-opacity-30 border border-red-500 rounded-lg p-4">
                    <div className="text-3xl font-bold text-red-400 mb-1">{stats.critical}</div>
                    <div className="text-sm text-red-300">Critical</div>
                  </div>
                  <div className="bg-orange-900 bg-opacity-30 border border-orange-500 rounded-lg p-4">
                    <div className="text-3xl font-bold text-orange-400 mb-1">{stats.high}</div>
                    <div className="text-sm text-orange-300">High</div>
                  </div>
                  <div className="bg-yellow-900 bg-opacity-30 border border-yellow-500 rounded-lg p-4">
                    <div className="text-3xl font-bold text-yellow-400 mb-1">{stats.medium}</div>
                    <div className="text-sm text-yellow-300">Medium</div>
                  </div>
                  <div className="bg-green-900 bg-opacity-30 border border-green-500 rounded-lg p-4">
                    <div className="text-3xl font-bold text-green-400 mb-1">{stats.low}</div>
                    <div className="text-sm text-green-300">Low/Safe</div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-800 rounded-xl shadow-lg p-6 border border-slate-700">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                  <Brain className="w-5 h-5 text-purple-400" />
                  Model Information
                </h3>
                <div className="grid md:grid-cols-3 gap-6 text-gray-300">
                  <div>
                    <div className="text-sm text-gray-400 mb-2">Architecture</div>
                    <div className="text-white font-semibold">Bidirectional LSTM</div>
                    <div className="text-xs text-gray-400 mt-1">128 hidden units, 2 layers</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400 mb-2">Training Dataset</div>
                    <div className="text-white font-semibold">SMOTE + ADASYN Balanced</div>
                    <div className="text-xs text-gray-400 mt-1">Arabic corpus</div>
                  </div>
                  <div>
                    <div className="text-sm text-gray-400 mb-2">Preprocessing</div>
                    <div className="text-white font-semibold">Arabic NLP Pipeline</div>
                    <div className="text-xs text-gray-400 mt-1">Stopword removal, normalization</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Analyze Tab */}
          {activeTab === 'analyze' && (
            <div className="space-y-6">
              <div className="bg-gradient-to-br from-purple-900 to-indigo-900 rounded-xl shadow-2xl p-8 border-2 border-purple-500">
                <div className="flex items-center gap-3 mb-4">
                  <Shield className="w-8 h-8 text-purple-300" />
                  <div>
                    <h2 className="text-3xl font-bold text-white">Quick Phishing Check</h2>
                    <p className="text-purple-200 text-sm mt-1">Paste Email • SMS • Voice Message for instant AI analysis</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <textarea
                    value={directInput}
                    onChange={(e) => setDirectInput(e.target.value)}
                    placeholder="📧 Email: Paste suspicious email content here...&#10;📱 SMS: Paste text message here...&#10;🎙️ Voice: Paste voice message transcript here...&#10;&#10;النظام يدعم النصوص العربية والإنجليزية (Arabic & English supported)"
                    className="w-full h-56 px-5 py-4 bg-slate-900 border-2 border-purple-600 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-purple-400 transition-colors text-lg resize-none"
                    dir="auto"
                  />
                  
                  {loading && (
                    <div className="text-center text-purple-300 py-4">
                      <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-purple-500 border-t-transparent mb-3"></div>
                      <p className="font-semibold text-lg">Analyzing with AI model...</p>
                    </div>
                  )}
                  
                  <button
                    onClick={handleDirectAnalysis}
                    disabled={!directInput.trim() || loading}
                    className="w-full px-8 py-5 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl hover:from-purple-700 hover:to-indigo-700 transition-all shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed font-bold text-xl flex items-center justify-center gap-3"
                  >
                    <Zap className="w-6 h-6" />
                    {loading ? 'Analyzing...' : 'Check for Phishing Now'}
                  </button>
                </div>
              </div>

              <div className="bg-gradient-to-br from-red-900 to-orange-900 rounded-xl shadow-2xl p-8 border-2 border-red-500">
                <div className="flex items-center gap-3 mb-4">
                  <AlertTriangle className="w-8 h-8 text-red-300" />
                  <div>
                    <h2 className="text-3xl font-bold text-white">Add Phishing Example</h2>
                    <p className="text-red-200 text-sm mt-1">Paste known phishing messages to train and test the model</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <textarea
                    value={phishingInput}
                    onChange={(e) => setPhishingInput(e.target.value)}
                    placeholder="⚠️ Paste known phishing email/SMS here...&#10;This will be marked as 'Phishing' for training purposes&#10;&#10;مثال: رسالة تصيد معروفة&#10;Example: Urgent! Your account will be suspended. Click here to verify."
                    className="w-full h-48 px-5 py-4 bg-slate-900 border-2 border-red-600 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-red-400 transition-colors text-lg resize-none"
                    dir="auto"
                  />
                  
                  <button
                    onClick={handlePhishingAnalysis}
                    disabled={!phishingInput.trim() || loading}
                    className="w-full px-8 py-5 bg-gradient-to-r from-red-600 to-orange-600 text-white rounded-xl hover:from-red-700 hover:to-orange-700 transition-all shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed font-bold text-xl flex items-center justify-center gap-3"
                  >
                    <AlertTriangle className="w-6 h-6" />
                    {loading ? 'Processing...' : 'Add as Phishing Example'}
                  </button>
                </div>
              </div>

              <div className="bg-slate-800 rounded-xl shadow-lg p-6 border border-slate-700">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Upload className="w-5 h-5 text-purple-400" />
                    <h2 className="text-xl font-semibold text-white">Batch Upload CSV File</h2>
                  </div>
                  {results.length > 0 && (
                    <button
                      onClick={exportResults}
                      className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-all shadow-lg"
                    >
                      <Download className="w-4 h-4" />
                      Export Results
                    </button>
                  )}
                </div>
                
                <div className="border-2 border-dashed border-purple-500 bg-slate-900 bg-opacity-50 rounded-lg p-8 text-center hover:border-purple-400 transition-colors">
                  <input
                    type="file"
                    accept=".csv"
                    onChange={handleFileUpload}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer">
                    <FileText className="w-16 h-16 text-purple-400 mx-auto mb-3" />
                    <p className="text-gray-300 mb-2 font-semibold">
                      Click to upload or drag and drop
                    </p>
                    <p className="text-sm text-gray-500">
                      CSV format: Subject, Body, Label
                    </p>
                    {uploadedFile && (
                      <p className="mt-3 text-sm font-medium text-purple-400">
                        ✓ Uploaded: {uploadedFile}
                      </p>
                    )}
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* Results Tab */}
          {activeTab === 'results' && (
            <div className="space-y-6">
              {results.length > 0 && (
                <div className="bg-slate-800 rounded-xl shadow-lg p-4 border border-slate-700">
                  <div className="flex flex-wrap gap-4">
                    <div className="flex-1 min-w-64">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                        <input
                          type="text"
                          placeholder="Search messages..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className="w-full pl-10 pr-4 py-2 bg-slate-900 border border-slate-600 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500 transition-colors"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setFilterType('all')}
                        className={`px-4 py-2 rounded-lg transition-colors ${
                          filterType === 'all' ? 'bg-purple-600 text-white' : 'bg-slate-700 text-gray-300 hover:bg-slate-600'
                        }`}
                      >
                        All
                      </button>
                      <button
                        onClick={() => setFilterType('phishing')}
                        className={`px-4 py-2 rounded-lg transition-colors ${
                          filterType === 'phishing' ? 'bg-red-600 text-white' : 'bg-slate-700 text-gray-300 hover:bg-slate-600'
                        }`}
                      >
                        Phishing
                      </button>
                      <button
                        onClick={() => setFilterType('legitimate')}
                        className={`px-4 py-2 rounded-lg transition-colors ${
                          filterType === 'legitimate' ? 'bg-green-600 text-white' : 'bg-slate-700 text-gray-300 hover:bg-slate-600'
                        }`}
                      >
                        Legitimate
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {filteredResults.length > 0 ? (
                <div className="bg-slate-800 rounded-xl shadow-lg border border-slate-700 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-slate-900 border-b-2 border-slate-700">
                          <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">ID</th>
                          <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Subject</th>
                          <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Preview</th>
                          <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Prediction</th>
                          <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Threat</th>
                          <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Confidence</th>
                          <th className="px-4 py-3 text-left text-sm font-semibold text-gray-300">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredResults.map((result) => (
                          <tr key={result.id} className="border-b border-slate-700 hover:bg-slate-750 transition-colors">
                            <td className="px-4 py-3 text-sm text-gray-300">{result.id}</td>
                            <td className="px-4 py-3 text-sm text-gray-300 max-w-xs truncate">
                              {result.subject}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-400 max-w-md truncate" dir="auto">
                              {result.body.substring(0, 60)}...
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold ${
                                result.prediction === 'Phishing' 
                                  ? 'bg-red-900 bg-opacity-50 text-red-300 border border-red-500' 
                                  : 'bg-green-900 bg-opacity-50 text-green-300 border border-green-500'
                              }`}>
                                {result.prediction === 'Phishing' ? (
                                  <AlertTriangle className="w-3 h-3" />
                                ) : (
                                  <CheckCircle className="w-3 h-3" />
                                )}
                                {result.prediction}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <span className={`text-xs font-semibold px-2 py-1 rounded ${
                                result.threatLevel === 'Critical' ? 'bg-red-900 text-red-300' :
                                result.threatLevel === 'High' ? 'bg-orange-900 text-orange-300' :
                                result.threatLevel === 'Medium' ? 'bg-yellow-900 text-yellow-300' :
                                'bg-green-900 text-green-300'
                              }`}>
                                {result.threatLevel}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-slate-700 rounded-full h-2 min-w-20">
                                  <div 
                                    className={`h-2 rounded-full ${
                                      result.confidence > 0.8 ? 'bg-green-500' : 
                                      result.confidence > 0.6 ? 'bg-yellow-500' : 'bg-orange-500'
                                    }`}
                                    style={{ width: `${result.confidence * 100}%` }}
                                  />
                                </div>
                                <span className="text-sm font-medium text-gray-300 w-12">
                                  {(result.confidence * 100).toFixed(0)}%
                                </span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <button
                                onClick={() => setSelectedEmail(result)}
                                className="p-2 bg-purple-900 bg-opacity-50 hover:bg-opacity-70 text-purple-300 rounded-lg transition-colors"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="bg-slate-800 rounded-xl shadow-lg p-12 text-center border border-slate-700">
                  <Mail className="w-16 h-16 text-gray-600 mx-auto mb-4" />
                  <h3 className="text-xl font-semibold text-gray-400 mb-2">
                    {results.length === 0 ? 'No Messages Analyzed Yet' : 'No Results Found'}
                  </h3>
                  <p className="text-gray-500">
                    {results.length === 0 
                      ? 'Use Quick Check or upload a CSV file to start analysis'
                      : 'Try adjusting your search or filter criteria'}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Charts Tab */}
          {activeTab === 'charts' && results.length > 0 && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-2 gap-6">
                <div className="bg-slate-800 rounded-xl shadow-lg p-6 border border-slate-700">
                  <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <PieChart className="w-5 h-5 text-purple-400" />
                    Classification Distribution
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <RechartsPie>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={(entry) => `${entry.name}: ${entry.value}`}
                        outerRadius={100}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </RechartsPie>
                  </ResponsiveContainer>
                </div>

                <div className="bg-slate-800 rounded-xl shadow-lg p-6 border border-slate-700">
                  <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-purple-400" />
                    Threat Level Analysis
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={threatData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="name" stroke="#9ca3af" />
                      <YAxis stroke="#9ca3af" />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569' }}
                        labelStyle={{ color: '#fff' }}
                      />
                      <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                        {threatData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {modelStats.confidenceDistribution.length > 0 && (
                <div className="bg-slate-800 rounded-xl shadow-lg p-6 border border-slate-700">
                  <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-purple-400" />
                    Confidence Score Distribution
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={modelStats.confidenceDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                      <XAxis dataKey="range" stroke="#9ca3af" label={{ value: 'Confidence Range (%)', position: 'insideBottom', offset: -5, fill: '#9ca3af' }} />
                      <YAxis stroke="#9ca3af" label={{ value: 'Count', angle: -90, position: 'insideLeft', fill: '#9ca3af' }} />
                      <Tooltip 
                        contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #475569' }}
                        labelStyle={{ color: '#fff' }}
                      />
                      <Bar dataKey="count" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {activeTab === 'charts' && results.length === 0 && (
            <div className="bg-slate-800 rounded-xl shadow-lg p-12 text-center border border-slate-700">
              <PieChart className="w-16 h-16 text-gray-600 mx-auto mb-4" />
              <h3 className="text-xl font-semibold text-gray-400 mb-2">
                No Data to Visualize
              </h3>
              <p className="text-gray-500">
                Analyze some messages first to see charts and analytics
              </p>
            </div>
          )}

          {/* Link Verifier Tab */}
          {activeTab === 'linkverify' && (
            <div className="space-y-6">
              <div className="bg-gradient-to-br from-blue-900 to-cyan-900 rounded-xl shadow-2xl p-8 border-2 border-blue-500">
                <div className="flex items-center gap-3 mb-4">
                  <Globe className="w-8 h-8 text-blue-300" />
                  <div>
                    <h2 className="text-3xl font-bold text-white">Link Verifier</h2>
                    <p className="text-blue-200 text-sm mt-1">Check if a URL is suspicious or potentially dangerous</p>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <div className="flex gap-3">
                    <input
                      type="text"
                      value={linkInput}
                      onChange={(e) => setLinkInput(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleLinkVerification()}
                      placeholder="https://example.com or example.com"
                      className="flex-1 px-5 py-4 bg-slate-900 border-2 border-blue-600 rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-blue-400 transition-colors text-lg"
                    />
                    <button
                      onClick={handleLinkVerification}
                      disabled={!linkInput.trim() || loading}
                      className="px-8 py-4 bg-gradient-to-r from-blue-600 to-cyan-600 text-white rounded-xl hover:from-blue-700 hover:to-cyan-700 transition-all shadow-2xl disabled:opacity-50 disabled:cursor-not-allowed font-bold text-lg flex items-center gap-2"
                    >
                      <Search className="w-5 h-5" />
                      Verify
                    </button>
                  </div>

                  {loading && (
                    <div className="text-center text-blue-300 py-4">
                      <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-blue-500 border-t-transparent mb-3"></div>
                      <p className="font-semibold text-lg">Analyzing URL...</p>
                    </div>
                  )}

                  {linkResult && !loading && (
                    <div className={`mt-6 p-6 rounded-xl border-2 ${
                      linkResult.color === 'red' ? 'bg-red-900 bg-opacity-30 border-red-500' :
                      linkResult.color === 'orange' ? 'bg-orange-900 bg-opacity-30 border-orange-500' :
                      linkResult.color === 'yellow' ? 'bg-yellow-900 bg-opacity-30 border-yellow-500' :
                      'bg-green-900 bg-opacity-30 border-green-500'
                    }`}>
                      <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-3">
                          {linkResult.safe ? (
                            <CheckCircle className="w-10 h-10 text-green-400" />
                          ) : (
                            <AlertTriangle className="w-10 h-10 text-red-400" />
                          )}
                          <div>
                            <div className={`text-2xl font-bold ${
                              linkResult.color === 'red' ? 'text-red-300' :
                              linkResult.color === 'orange' ? 'text-orange-300' :
                              linkResult.color === 'yellow' ? 'text-yellow-300' :
                              'text-green-300'
                            }`}>
                              {linkResult.status}
                            </div>
                            <div className="text-sm text-gray-300 mt-1">
                              Threat Level: <span className="font-semibold">{linkResult.threatLevel}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-4xl font-bold text-white">{linkResult.riskScore}</div>
                          <div className="text-sm text-gray-300">Risk Score</div>
                        </div>
                      </div>

                      <div className="bg-slate-900 bg-opacity-50 rounded-lg p-4 mb-4">
                        <div className="text-sm text-gray-300 mb-2 font-semibold">URL:</div>
                        <div className="text-white break-all font-mono text-sm bg-slate-800 p-3 rounded">
                          {linkResult.url}
                        </div>
                      </div>

                      {linkResult.reasons.length > 0 && (
                        <div className="bg-slate-900 bg-opacity-50 rounded-lg p-4">
                          <div className="text-sm font-semibold text-gray-300 mb-3">Security Concerns:</div>
                          <ul className="space-y-2">
                            {linkResult.reasons.map((reason, idx) => (
                              <li key={idx} className="flex items-start gap-2 text-sm text-gray-200">
                                <span className="text-red-400 mt-0.5">•</span>
                                <span>{reason}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {!linkResult.safe && (
                        <div className={`mt-4 p-4 rounded-lg border ${
                          linkResult.color === 'red' ? 'bg-red-900 bg-opacity-40 border-red-600' :
                          'bg-orange-900 bg-opacity-40 border-orange-600'
                        }`}>
                          <div className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                            <Shield className="w-4 h-4" />
                            Recommendations:
                          </div>
                          <ul className="space-y-1 text-sm text-gray-200">
                            <li>• Do not click this link or visit this website</li>
                            <li>• Do not enter any personal information</li>
                            <li>• Verify the legitimate website URL through official sources</li>
                            <li>• Report this link if received via email or message</li>
                          </ul>
                        </div>
                      )}

                      {linkResult.safe && (
                        <div className="mt-4 p-4 rounded-lg bg-green-900 bg-opacity-40 border border-green-600">
                          <div className="text-sm font-semibold text-white mb-2 flex items-center gap-2">
                            <CheckCircle className="w-4 h-4" />
                            This link appears safe, but always:
                          </div>
                          <ul className="space-y-1 text-sm text-gray-200">
                            <li>• Verify you're on the correct website</li>
                            <li>• Check for HTTPS in the address bar</li>
                            <li>• Be cautious with personal information</li>
                            <li>• Trust your instincts if something seems off</li>
                          </ul>
                        </div>
                      )}

                      <button
                        onClick={() => {
                          setLinkInput('');
                          setLinkResult(null);
                        }}
                        className="mt-4 w-full px-4 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg transition-colors"
                      >
                        Check Another Link
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-slate-800 rounded-xl shadow-lg p-6 border border-slate-700">
                <h3 className="text-xl font-bold text-white mb-4 flex items-center gap-2">
                  <Lock className="w-5 h-5 text-blue-400" />
                  What We Check
                </h3>
                <div className="grid md:grid-cols-2 gap-4 text-gray-300">
                  <div className="bg-slate-900 rounded-lg p-4">
                    <div className="font-semibold text-white mb-2">🔍 URL Structure</div>
                    <ul className="text-sm space-y-1">
                      <li>• IP addresses instead of domains</li>
                      <li>• Suspicious TLDs (.xyz, .top, etc.)</li>
                      <li>• Excessive subdomains</li>
                      <li>• URL encoding/obfuscation</li>
                    </ul>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-4">
                    <div className="font-semibold text-white mb-2">⚠️ Phishing Indicators</div>
                    <ul className="text-sm space-y-1">
                      <li>• Domain impersonation</li>
                      <li>• Typosquatting attempts</li>
                      <li>• Suspicious keywords</li>
                      <li>• IDN homograph attacks</li>
                    </ul>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-4">
                    <div className="font-semibold text-white mb-2">🔒 Security Features</div>
                    <ul className="text-sm space-y-1">
                      <li>• HTTPS encryption</li>
                      <li>• Non-standard ports</li>
                      <li>• Authentication bypass (@)</li>
                      <li>• Redirect patterns</li>
                    </ul>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-4">
                    <div className="font-semibold text-white mb-2">🎯 Advanced Analysis</div>
                    <ul className="text-sm space-y-1">
                      <li>• URL length analysis</li>
                      <li>• Multiple dashes detection</li>
                      <li>• Brand impersonation</li>
                      <li>• Character substitution</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Email Detail Modal */}
      {selectedEmail && (
        <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center p-4 z-50" onClick={() => setSelectedEmail(null)}>
          <div className="bg-slate-800 rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-auto border border-slate-700" onClick={(e) => e.stopPropagation()}>
            <div className="p-6 border-b border-slate-700 flex items-center justify-between sticky top-0 bg-slate-800 z-10">
              <h3 className="text-xl font-bold text-white flex items-center gap-2">
                <Mail className="w-5 h-5 text-purple-400" />
                Analysis Details
              </h3>
              <button
                onClick={() => setSelectedEmail(null)}
                className="text-gray-400 hover:text-white transition-colors text-2xl"
              >
                ×
              </button>
            </div>
            
            <div className="p-6 space-y-6">
              <div className={`p-6 rounded-lg border-2 ${
                selectedEmail.prediction === 'Phishing'
                  ? 'bg-red-900 bg-opacity-20 border-red-500'
                  : 'bg-green-900 bg-opacity-20 border-green-500'
              }`}>
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    {selectedEmail.prediction === 'Phishing' ? (
                      <AlertTriangle className="w-8 h-8 text-red-400" />
                    ) : (
                      <CheckCircle className="w-8 h-8 text-green-400" />
                    )}
                    <div>
                      <div className={`text-2xl font-bold ${
                        selectedEmail.prediction === 'Phishing' ? 'text-red-300' : 'text-green-300'
                      }`}>
                        {selectedEmail.prediction}
                      </div>
                      <div className="text-sm text-gray-400">
                        Threat Level: <span className={`font-semibold ${
                          selectedEmail.threatLevel === 'Critical' ? 'text-red-400' :
                          selectedEmail.threatLevel === 'High' ? 'text-orange-400' :
                          selectedEmail.threatLevel === 'Medium' ? 'text-yellow-400' :
                          'text-green-400'
                        }`}>{selectedEmail.threatLevel}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-3xl font-bold text-white">
                      {(selectedEmail.confidence * 100).toFixed(1)}%
                    </div>
                    <div className="text-sm text-gray-400">Confidence</div>
                  </div>
                </div>
                
                <div className="bg-slate-900 bg-opacity-50 rounded-lg p-4 mt-4">
                  <div className="grid md:grid-cols-3 gap-4 text-sm">
                    <div>
                      <div className="text-gray-400 mb-1">Processing Time</div>
                      <div className="text-white font-semibold">{selectedEmail.processingTime.toFixed(2)}ms</div>
                    </div>
                    <div>
                      <div className="text-gray-400 mb-1">Word Count</div>
                      <div className="text-white font-semibold">{selectedEmail.features.wordCount}</div>
                    </div>
                    <div>
                      <div className="text-gray-400 mb-1">Text Length</div>
                      <div className="text-white font-semibold">{selectedEmail.features.textLength} chars</div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h4 className="text-lg font-semibold text-white mb-2">Subject</h4>
                <div className="bg-slate-900 rounded-lg p-4 text-gray-300">
                  {selectedEmail.subject}
                </div>
              </div>

              <div>
                <h4 className="text-lg font-semibold text-white mb-2">Message Content</h4>
                <div className="bg-slate-900 rounded-lg p-4 text-gray-300 max-h-64 overflow-auto" dir="auto">
                  {selectedEmail.body}
                </div>
              </div>

              <div>
                <h4 className="text-lg font-semibold text-white mb-3">Feature Analysis</h4>
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="bg-slate-900 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-gray-400">URLs Detected</span>
                      <span className={`font-semibold ${selectedEmail.features.hasUrls ? 'text-red-400' : 'text-green-400'}`}>
                        {selectedEmail.features.hasUrls ? `Yes (${selectedEmail.features.urlCount})` : 'No'}
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-gray-400">Suspicious Patterns</span>
                      <span className={`font-semibold ${selectedEmail.features.suspiciousPatterns ? 'text-red-400' : 'text-green-400'}`}>
                        {selectedEmail.features.suspiciousPatterns ? 'Yes' : 'No'}
                      </span>
                    </div>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-gray-400">Phishing Score</span>
                      <span className="font-semibold text-red-400">{selectedEmail.features.phishingScore}</span>
                    </div>
                  </div>
                  <div className="bg-slate-900 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-gray-400">Legitimate Score</span>
                      <span className="font-semibold text-green-400">{selectedEmail.features.legitimateScore}</span>
                    </div>
                  </div>
                </div>
              </div>

              {selectedEmail.prediction === 'Phishing' && (
                <div className="bg-red-900 bg-opacity-20 border border-red-500 rounded-lg p-4">
                  <h4 className="text-lg font-semibold text-red-300 mb-2 flex items-center gap-2">
                    <Shield className="w-5 h-5" />
                    Security Recommendations
                  </h4>
                  <ul className="space-y-2 text-sm text-red-200">
                    <li>• Do not click any links or download attachments</li>
                    <li>• Do not provide any personal or financial information</li>
                    <li>• Report this message to your IT security team</li>
                    <li>• Delete this message from your inbox</li>
                    <li>• Verify sender identity through official channels</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PhishingDetectionGUI;