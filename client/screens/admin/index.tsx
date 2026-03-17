import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { FontAwesome6 } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useSafeRouter } from '@/hooks/useSafeRouter';
import { useTheme } from '@/hooks/useTheme';
import { useLicense } from '@/contexts/LicenseContext';
import { Screen } from '@/components/Screen';
import { createStyles } from './styles';

// 授权类型配置
const LICENSE_TYPES = [
  { key: 'trial', label: '试用版', days: 1 },
  { key: 'monthly', label: '月卡', days: 30 },
  { key: 'half_yearly', label: '半年卡', days: 180 },
  { key: 'yearly', label: '年卡', days: 365 },
];

export default function AdminScreen() {
  const { theme, isDark } = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const router = useSafeRouter();
  const { user, isAuthenticated, createLicenses, logout } = useLicense();
  
  // 表单状态
  const [selectedType, setSelectedType] = useState('trial');
  const [count, setCount] = useState('1');
  const [isCreating, setIsCreating] = useState(false);
  const [createdCodes, setCreatedCodes] = useState<string[]>([]);
  
  // 检查权限
  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'admin') {
      router.replace('/admin-login');
    }
  }, [isAuthenticated, user, router]);
  
  // 生成授权码
  const handleCreate = async () => {
    const countNum = parseInt(count, 10);
    if (isNaN(countNum) || countNum < 1 || countNum > 100) {
      Alert.alert('错误', '数量必须在1-100之间');
      return;
    }
    
    setIsCreating(true);
    const result = await createLicenses(selectedType, countNum);
    setIsCreating(false);
    
    if (result.success && result.codes) {
      setCreatedCodes(result.codes);
      Alert.alert('成功', `成功创建 ${result.codes.length} 个授权码`);
    } else {
      Alert.alert('错误', result.error || '创建失败');
    }
  };
  
  // 复制授权码
  const handleCopyCode = async (code: string) => {
    await Clipboard.setStringAsync(code);
    Alert.alert('已复制', code);
  };
  
  // 复制所有授权码
  const handleCopyAll = async () => {
    if (createdCodes.length === 0) return;
    const allCodes = createdCodes.join('\n');
    await Clipboard.setStringAsync(allCodes);
    Alert.alert('已复制', `已复制 ${createdCodes.length} 个授权码`);
  };
  
  // 退出登录
  const handleLogout = () => {
    Alert.alert(
      '确认退出',
      '确定要退出管理员账号吗？',
      [
        { text: '取消', style: 'cancel' },
        { 
          text: '退出', 
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/');
          }
        }
      ]
    );
  };
  
  // 非管理员不显示内容
  if (!isAuthenticated || user?.role !== 'admin') {
    return (
      <Screen backgroundColor={theme.backgroundRoot} statusBarStyle="light">
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </Screen>
    );
  }
  
  return (
    <Screen backgroundColor={theme.backgroundRoot} statusBarStyle="light">
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* 标题栏 */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <FontAwesome6 name="user-shield" size={24} color={theme.primary} />
            <View style={styles.headerTitleContainer}>
              <Text style={styles.headerTitle}>管理面板</Text>
              <Text style={styles.headerSubtitle}>{user?.email}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <FontAwesome6 name="right-from-bracket" size={18} color={theme.error} />
          </TouchableOpacity>
        </View>
        
        {/* 创建授权码 */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>创建授权码</Text>
          
          {/* 授权类型选择 */}
          <Text style={styles.inputLabel}>授权类型</Text>
          <View style={styles.typeSelector}>
            {LICENSE_TYPES.map((type) => (
              <TouchableOpacity
                key={type.key}
                style={[
                  styles.typeButton,
                  selectedType === type.key && styles.typeButtonActive,
                ]}
                onPress={() => setSelectedType(type.key)}
              >
                <Text style={[
                  styles.typeButtonText,
                  selectedType === type.key && styles.typeButtonTextActive,
                ]}>
                  {type.label}
                </Text>
                <Text style={[
                  styles.typeButtonDays,
                  selectedType === type.key && styles.typeButtonTextActive,
                ]}>
                  {type.days}天
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          
          {/* 数量输入 */}
          <Text style={styles.inputLabel}>数量 (1-100)</Text>
          <TextInput
            style={styles.input}
            value={count}
            onChangeText={setCount}
            keyboardType="numeric"
            maxLength={3}
            placeholder="1"
            placeholderTextColor={theme.textMuted}
          />
          
          {/* 生成按钮 */}
          <TouchableOpacity
            style={[styles.createButton, isCreating && styles.createButtonDisabled]}
            onPress={handleCreate}
            disabled={isCreating}
          >
            {isCreating ? (
              <ActivityIndicator color={theme.buttonPrimaryText} />
            ) : (
              <>
                <FontAwesome6 name="plus" size={18} color={theme.buttonPrimaryText} style={{ marginRight: 8 }} />
                <Text style={styles.createButtonText}>生成授权码</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
        
        {/* 生成的授权码列表 */}
        {createdCodes.length > 0 && (
          <View style={styles.card}>
            <View style={styles.codesHeader}>
              <Text style={styles.cardTitle}>生成的授权码</Text>
              <TouchableOpacity style={styles.copyAllButton} onPress={handleCopyAll}>
                <FontAwesome6 name="copy" size={14} color={theme.primary} style={{ marginRight: 4 }} />
                <Text style={styles.copyAllText}>复制全部</Text>
              </TouchableOpacity>
            </View>
            
            <View style={styles.codesList}>
              {createdCodes.map((code, index) => (
                <TouchableOpacity
                  key={index}
                  style={styles.codeItem}
                  onPress={() => handleCopyCode(code)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.codeIndex}>{index + 1}</Text>
                  <Text style={styles.codeText}>{code}</Text>
                  <FontAwesome6 name="copy" size={14} color={theme.primary} />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
        
        {/* 返回首页 */}
        <TouchableOpacity style={styles.backButton} onPress={() => router.replace('/')}>
          <FontAwesome6 name="arrow-left" size={16} color={theme.textMuted} style={{ marginRight: 8 }} />
          <Text style={styles.backButtonText}>返回首页</Text>
        </TouchableOpacity>
      </ScrollView>
    </Screen>
  );
}
