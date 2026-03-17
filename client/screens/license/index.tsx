import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { FontAwesome6 } from '@expo/vector-icons';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useTheme } from '@/hooks/useTheme';
import { useLicense, LicenseStatus } from '@/contexts/LicenseContext';
import { Screen } from '@/components/Screen';
import { createStyles } from './styles';

// 版本号 - 每次 OTA 更新后修改此值
const APP_VERSION = 'v1.4.0-OTA';

// 授权类型配置
const LICENSE_TYPES = [
  { key: 'trial', label: '试用版', days: 1 },
  { key: 'monthly', label: '月卡', days: 30 },
  { key: 'half_yearly', label: '半年卡', days: 180 },
  { key: 'yearly', label: '年卡', days: 365 },
];

export default function LicenseScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  
  const {
    licenseStatus,
    isLoading,
    isBackendConfigured,
    activateLicense,
    verifyLicense,
    backendUrl,
    configureBackend,
  } = useLicense();

  // 本地状态
  const [licenseCode, setLicenseCode] = useState('');
  const [isActivating, setIsActivating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 后端配置状态
  const [showConfig, setShowConfig] = useState(false);
  const [configUrl, setConfigUrl] = useState(() => {
    if (backendUrl && !backendUrl.includes('192.168.') && !backendUrl.includes('localhost') && !backendUrl.includes('127.0.0.1')) {
      return backendUrl;
    }
    // Web 端默认本地地址，移动端默认公网地址
    return Platform.OS === 'web' ? 'http://localhost:9091' : 'http://121.196.226.188:9091';
  });
  const [isConfiguring, setIsConfiguring] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);

  // 页面加载时验证授权
  useEffect(() => {
    if (!isLoading && isBackendConfigured) {
      verifyLicense();
    }
  }, [isLoading, isBackendConfigured, verifyLicense]);

  // 配置后端地址
  const handleConfigureBackend = async () => {
    if (!configUrl.trim()) {
      setConfigError('请输入服务器地址');
      return;
    }

    setIsConfiguring(true);
    setConfigError(null);

    const success = await configureBackend(configUrl.trim());

    if (success) {
      setShowConfig(false);
      Alert.alert('成功', '服务器配置成功！');
      verifyLicense();
    } else {
      setConfigError('连接失败，请检查地址是否正确');
    }

    setIsConfiguring(false);
  };

  // 激活授权码
  const handleActivate = async () => {
    if (!licenseCode.trim()) {
      setError('请输入授权码');
      return;
    }

    if (licenseCode.length !== 16) {
      setError('授权码应为16位字符');
      return;
    }

    setIsActivating(true);
    setError(null);

    const result = await activateLicense(licenseCode.trim().toUpperCase());

    if (result.success) {
      setLicenseCode('');
      Alert.alert('成功', '授权激活成功！');
    } else {
      setError(result.error || '激活失败');
    }

    setIsActivating(false);
  };

  // 渲染后端配置
  const renderBackendConfig = () => {
    if (!showConfig) {
      return (
        <TouchableOpacity 
          style={styles.configToggle}
          onPress={() => setShowConfig(true)}
        >
          <FontAwesome6 name="server" size={16} color={theme.textMuted} />
          <Text style={styles.configToggleText}>
            服务器: {backendUrl || '未配置'}
          </Text>
          <FontAwesome6 name="chevron-down" size={12} color={theme.textMuted} />
        </TouchableOpacity>
      );
    }

    return (
      <View style={styles.configContainer}>
        <View style={styles.configHeader}>
          <FontAwesome6 name="server" size={18} color={theme.primary} />
          <Text style={styles.configTitle}>服务器配置</Text>
          <TouchableOpacity onPress={() => setShowConfig(false)}>
            <FontAwesome6 name="xmark" size={18} color={theme.textMuted} />
          </TouchableOpacity>
        </View>

        <Text style={styles.configHint}>
          请输入后端服务器地址
        </Text>

        <TextInput
          style={[styles.input, styles.configInput]}
          value={configUrl}
          onChangeText={(text) => {
            setConfigUrl(text);
            setConfigError(null);
          }}
          placeholder={Platform.OS === 'web' ? 'http://localhost:9091' : 'http://121.196.226.188:9091'}
          placeholderTextColor={theme.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
        />

        {configError && <Text style={styles.errorText}>{configError}</Text>}

        <TouchableOpacity
          style={[styles.button, styles.buttonPrimary, isConfiguring && styles.buttonDisabled]}
          onPress={handleConfigureBackend}
          disabled={isConfiguring}
        >
          {isConfiguring ? (
            <ActivityIndicator color={theme.buttonPrimaryText} />
          ) : (
            <>
              <FontAwesome6 name="link" size={16} color={theme.buttonPrimaryText} style={{ marginRight: 8 }} />
              <Text style={[styles.buttonText, styles.buttonPrimaryText]}>测试并保存</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  // 渲染授权状态
  const renderLicenseStatus = () => {
    if (!isBackendConfigured) {
      return (
        <View style={styles.statusCard}>
          <FontAwesome6 name="server" size={32} color={theme.textMuted} style={{ marginBottom: 12 }} />
          <Text style={styles.statusLabel}>授权状态</Text>
          <Text style={[styles.statusValue, { color: theme.textMuted }]}>未连接服务器</Text>
          <Text style={styles.statusExpired}>请先配置服务器地址</Text>
        </View>
      );
    }

    if (!licenseStatus) {
      return (
        <View style={styles.statusCard}>
          <Text style={styles.statusLabel}>授权状态</Text>
          <Text style={[styles.statusValue, { color: theme.textMuted }]}>未授权</Text>
          <Text style={styles.statusExpired}>请输入授权码激活</Text>
        </View>
      );
    }

    // 已授权状态
    if (licenseStatus.valid) {
      return (
        <View style={styles.statusCard}>
          <View style={styles.statusHeader}>
            <FontAwesome6 name="circle-check" size={32} color={theme.success} style={{ marginBottom: 8 }} />
            <Text style={[styles.statusValue, { color: theme.success }]}>已授权</Text>
          </View>
          
          {licenseStatus.totalRemainingDays && (
            <Text style={styles.statusSubtext}>
              剩余 {licenseStatus.totalRemainingDays} 天
            </Text>
          )}
          
          {licenseStatus.latestExpiresAt && (
            <Text style={styles.statusDate}>
              到期日期: {new Date(licenseStatus.latestExpiresAt).toLocaleDateString('zh-CN')}
            </Text>
          )}
          
          {/* 开启辅助按钮 */}
          <TouchableOpacity
            style={[styles.button, styles.buttonPrimary, { marginTop: 20 }]}
            onPress={() => router.navigate('/game')}
          >
            <FontAwesome6 name="play" size={18} color={theme.buttonPrimaryText} style={{ marginRight: 8 }} />
            <Text style={[styles.buttonText, styles.buttonPrimaryText]}>开启辅助</Text>
          </TouchableOpacity>
          
          {/* 显示所有授权 */}
          {licenseStatus.licenses && licenseStatus.licenses.length > 0 && (
            <View style={{ marginTop: 20, width: '100%' }}>
              <Text style={[styles.statusLabel, { marginBottom: 8 }]}>授权明细</Text>
              {licenseStatus.licenses.map((lic, index) => {
                const expiresAt = lic.expiresAt ? new Date(lic.expiresAt) : null;
                const days = lic.validDays || lic.remainingDays || 0;
                const activatedAt = lic.activatedAt ? new Date(lic.activatedAt) : null;
                
                return (
                  <View key={index} style={styles.licenseItem}>
                    <View style={styles.licenseItemLeft}>
                      <Text style={styles.licenseItemType}>
                        {LICENSE_TYPES.find(t => t.key === lic.licenseType)?.label || lic.licenseType}
                      </Text>
                      {activatedAt && expiresAt && (
                        <Text style={styles.licenseItemDate}>
                          {activatedAt.toLocaleDateString('zh-CN')} - {expiresAt.toLocaleDateString('zh-CN')}
                        </Text>
                      )}
                    </View>
                    <View style={styles.licenseItemRight}>
                      <Text style={styles.licenseItemDays}>
                        {lic.remainingDays}天
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      );
    }

    // 已过期状态
    return (
      <View style={styles.statusCard}>
        <FontAwesome6 name="circle-xmark" size={32} color={theme.error} style={{ marginBottom: 8 }} />
        <Text style={styles.statusLabel}>授权状态</Text>
        <Text style={[styles.statusValue, { color: theme.error }]}>已过期</Text>
        {licenseStatus.latestExpiresAt && (
          <Text style={styles.statusExpired}>
            已于 {new Date(licenseStatus.latestExpiresAt).toLocaleDateString('zh-CN')} 过期
          </Text>
        )}
      </View>
    );
  };

  // 渲染授权码输入
  const renderLicenseInput = () => {
    if (!isBackendConfigured) return null;
    
    return (
      <View style={styles.inputContainer}>
        <Text style={styles.inputLabel}>输入授权码</Text>
        <TextInput
          style={styles.input}
          value={licenseCode}
          onChangeText={(text) => {
            setLicenseCode(text.toUpperCase());
            setError(null);
          }}
          placeholder="XXXX-XXXX-XXXX-XXXX"
          placeholderTextColor={theme.textMuted}
          maxLength={16}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <Text style={styles.inputHint}>16位字母数字组合</Text>
        
        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, styles.buttonPrimary, isActivating && styles.buttonDisabled]}
          onPress={handleActivate}
          disabled={isActivating}
        >
          {isActivating ? (
            <ActivityIndicator color={theme.buttonPrimaryText} />
          ) : (
            <Text style={[styles.buttonText, styles.buttonPrimaryText]}>激活授权</Text>
          )}
        </TouchableOpacity>
      </View>
    );
  };

  // 加载状态
  if (isLoading) {
    return (
      <Screen backgroundColor={theme.backgroundRoot} statusBarStyle="light">
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
          <Text style={styles.loadingText}>加载中...</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle="light">
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Hero 区域 */}
        <View style={styles.heroContainer}>
          <Text style={styles.heroLabel}>MAHJONG ASSISTANT</Text>
          <Text style={styles.heroTitle}>麻将辅助器</Text>
          <Text style={styles.heroSubtitle}>万条筒+红中(癞子) · 无风牌</Text>
          <Text style={[styles.heroSubtitle, { color: theme.primary, marginTop: 4 }]}>版本: {APP_VERSION}</Text>
          <LinearGradient
            colors={[theme.primary, theme.accent]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.heroDivider}
          />
        </View>

        {/* 后端配置 */}
        {renderBackendConfig()}

        {/* 授权状态 */}
        {renderLicenseStatus()}

        {/* 授权码输入 */}
        {renderLicenseInput()}
        
        {/* 管理员入口 */}
        <TouchableOpacity 
          style={styles.adminButton} 
          onPress={() => router.navigate('/admin-login')}
        >
          <FontAwesome6 name="user-shield" size={16} color={theme.textMuted} style={{ marginRight: 8 }} />
          <Text style={styles.adminButtonText}>管理员入口</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}
