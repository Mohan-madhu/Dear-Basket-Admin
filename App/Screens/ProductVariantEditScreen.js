import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, Image, Alert, Switch, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useLoading } from '../../App_Utils/Contexts/LoadingContext';
import { API, getUserFacingErrorMessage } from '../../App_Utils/Services/APIService';
import { useNavigation, useRoute } from '@react-navigation/native';
import Storage from '../../App_Utils/Services/StorageService';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const VariantEditScreen = () => {
    const { setLoading } = useLoading();
    const navigation = useNavigation();
    const route = useRoute();
    const { variant, product, productAttributesold, variantAttributesold } = route.params;

    const [variantData, setVariantData] = useState(variant);
    const [productAttributes, setProductAttributes] = useState(productAttributesold);
    const [variantAttributes, setVariantAttributes] = useState(variantAttributesold);
    const [isEditing, setIsEditing] = useState(false);
    const [errors, setErrors] = useState({});
    const [showAddAttributeModal, setShowAddAttributeModal] = useState(false);
    const [weightUnit, setWeightUnit] = useState('kg');
    const [newAttribute, setNewAttribute] = useState({
        attributename: '',
        attributevalue: '',
        displayorder: ''
    });

    const normalizeNumericText = (value) => String(value || '').replace(/[^0-9.]/g, '');

    const normalizeSkuForSave = (value) => {
        const sku = String(value || '').trim();
        if (!sku || sku.toLowerCase() === 'no sku') return null;
        return sku;
    };

    const toNumberOrZero = (value) => {
        const parsed = Number(String(value ?? '').replace(/^0+(?=\d)/, ''));
        return Number.isFinite(parsed) ? parsed : 0;
    };

    const isNonNegativePrice = (value) => {
        const text = String(value ?? '').trim();
        return /^\d+(?:\.\d{1,2})?$/.test(text) && Number.isFinite(Number(text)) && Number(text) >= 0;
    };

    const isNonNegativeInteger = (value) => {
        const text = String(value ?? '').trim();
        return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) && Number(text) >= 0;
    };

    const convertWeightToKg = (value, unit) => {
        const parsed = parseFloat(value);
        if (!Number.isFinite(parsed)) return value || '';
        return unit === 'g' ? (parsed / 1000).toString() : parsed.toString();
    };

    const switchWeightUnit = (nextUnit) => {
        if (nextUnit === weightUnit || !isEditing) return;

        setVariantData(prev => {
            const parsed = parseFloat(prev?.weight);
            if (!Number.isFinite(parsed)) return prev;

            return {
                ...prev,
                weight: nextUnit === 'g' ? (parsed * 1000).toString() : (parsed / 1000).toString()
            };
        });
        setWeightUnit(nextUnit);
    };

    const handleInputChange = (field, value) => {
        setVariantData(prev => ({
            ...prev,
            [field]: value
        }));
    };

    const handleAttributeChange = (attributeId, newValue, isVariantAttribute = true) => {
        if (isVariantAttribute) {
            setVariantAttributes(prev => prev.map(attr =>
                attr.attributeid === attributeId ? { ...attr, attributevalue: newValue } : attr
            ));
        } else {
            setProductAttributes(prev => prev.map(attr =>
                attr.attributeid === attributeId ? { ...attr, attributevalue: newValue } : attr
            ));
        }
    };

    const handleDeleteAttribute = (attributeId, isVariantAttribute = true) => {
        Alert.alert(
            "Delete Attribute",
            "Are you sure you want to delete this attribute?",
            [
                {
                    text: "Cancel",
                    style: "cancel"
                },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            setLoading(true, "Deleting attribute...");
                            await API.DELETE(`ProductAttributes/${attributeId}`);
                            
                            if (isVariantAttribute) {
                                setVariantAttributes(prev => prev.filter(attr => attr.attributeid !== attributeId));
                            } else {
                                setProductAttributes(prev => prev.filter(attr => attr.attributeid !== attributeId));
                            }
                            
                            Alert.alert("Success", "Attribute deleted successfully");
                        } catch (error) {
                            Alert.alert("Error", "Failed to delete attribute");
                        } finally {
                            setLoading(false);
                        }
                    }
                }
            ]
        );
    };

    const handleAddAttribute = async () => {
        if (!newAttribute.attributename.trim() || !newAttribute.attributevalue.trim()) {
            Alert.alert("Error", "Please fill in both attribute name and value");
            return;
        }

        try {
            setLoading(true, "Adding new attribute...");
            const USER = await Storage.getData("USER");

            const attributeData = {
                productid: product.productid,
                variantid: variant.variantid,
                attributename: newAttribute.attributename,
                attributevalue: newAttribute.attributevalue,
                displayorder: parseInt(newAttribute.displayorder) || 999,
                rcu: USER
            };

            const response = await API.POST("ProductAttributes", attributeData);
            
            if (response) {
                setVariantAttributes(prev => [...prev, response]);
                setShowAddAttributeModal(false);
                setNewAttribute({
                    attributename: '',
                    attributevalue: '',
                    displayorder: ''
                });
                Alert.alert("Success", "Attribute added successfully");
            }
        } catch (error) {
            Alert.alert("Error", "Failed to add attribute");
        } finally {
            setLoading(false);
        }
    };

    const validateForm = () => {
        const newErrors = {};

        if (!variantData.variantname?.trim()) {
            newErrors.variantname = 'Variant name is required';
        }
        if (!isNonNegativePrice(variantData.baseprice)) {
            newErrors.baseprice = 'Base price must be a valid non-negative number (up to 2 decimals)';
        }
        if (!isNonNegativePrice(variantData.sellingprice)) {
            newErrors.sellingprice = 'Selling price must be a valid non-negative number (up to 2 decimals)';
        }
        if (!isNonNegativeInteger(variantData.stockquantity)) {
            newErrors.stockquantity = 'Stock quantity must be a non-negative whole number';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const saveChanges = async () => {
        if (!validateForm()) return;

        try {
            setLoading(true, "Saving changes...");
            const USER = await Storage.getData("USER");
            const payload = {
                ...variantData,
                weight: convertWeightToKg(variantData.weight, weightUnit),
                baseprice: Number(variantData.baseprice),
                sellingprice: Number(variantData.sellingprice),
                discountpercentage: toNumberOrZero(variantData.discountpercentage),
                stockquantity: Number(variantData.stockquantity),
                luu: USER
            };
            const sku = normalizeSkuForSave(variantData.sku);
            if (sku) {
                payload.sku = sku;
            } else {
                delete payload.sku;
            }

            // Update variant basic info
            await API.PUT("ProductVariant", payload);

            // Update variant attributes
            for (const attr of variantAttributes) {
                await API.PUT(`ProductAttributes/${attr.attributeid}`, {
                    attributevalue: attr.attributevalue,
                    luu: USER
                });
            }

            Alert.alert("Success", "Variant updated successfully");
            navigation.goBack();
        } catch (error) {
            Alert.alert(
                "Error",
                getUserFacingErrorMessage(error, "Failed to save changes")
            );
        } finally {
            setLoading(false);
        }
    };

    const AttributeSection = ({ title, attributes, editable = false, isVariantSection = false }) => (
        <View className="mb-6">
            <View className="flex-row justify-between items-center mb-3">
                <Text className="text-lg font-bold text-gray-800">{title}</Text>
                {isVariantSection && isEditing && (
                    <TouchableOpacity 
                        onPress={() => setShowAddAttributeModal(true)}
                        className="flex-row items-center bg-green-600 px-3 py-2 rounded-lg"
                    >
                        <Icon name="plus" size={16} color="white" />
                        <Text className="text-white ml-1 font-medium">Add Attribute</Text>
                    </TouchableOpacity>
                )}
            </View>
            
            <View className="bg-gray-50 rounded-lg p-4">
                {attributes.length === 0 ? (
                    <Text className="text-gray-500 text-center py-4">No attributes available</Text>
                ) : (
                    attributes.map((attr, index) => (
                        <View key={attr.attributeid} className={`flex-row justify-between items-center py-3 ${index < attributes.length - 1 ? 'border-b border-gray-200' : ''}`}>
                            <View className="flex-1">
                                <Text className="text-gray-600 font-medium capitalize">
                                    {attr.attributename.replace(/_/g, ' ')}
                                </Text>
                                {attr.displayorder && (
                                    <Text className="text-gray-400 text-xs">Order: {attr.displayorder}</Text>
                                )}
                            </View>
                            
                            <View className="flex-row items-center flex-1">
                                {editable ? (
                                    <TextInput
                                        value={attr.attributevalue}
                                        onChangeText={(text) => handleAttributeChange(attr.attributeid, text, isVariantSection)}
                                        className="text-gray-800 font-normal flex-1 text-right bg-white border border-gray-300 rounded px-2 py-1 mr-2"
                                    />
                                ) : (
                                    <Text className="text-gray-800 font-normal flex-1 text-right">
                                        {attr.attributevalue}
                                    </Text>
                                )}
                                
                                {isVariantSection && isEditing && (
                                    <TouchableOpacity 
                                        onPress={() => handleDeleteAttribute(attr.attributeid, isVariantSection)}
                                        className="p-2 bg-red-100 rounded-full ml-2"
                                    >
                                        <Icon name="trash-can" size={16} color="#DC2626" />
                                    </TouchableOpacity>
                                )}
                            </View>
                        </View>
                    ))
                )}
            </View>
        </View>
    );

    return (
        <KeyboardAvoidingView
            className="flex-1 bg-gray-50"
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
        >
            {/* Header */}
            <View className="bg-white p-4 shadow-sm">
                <View className="flex-row items-center justify-between">
                    <TouchableOpacity onPress={() => navigation.goBack()}>
                        <Icon name="arrow-left" size={24} color="#374151" />
                    </TouchableOpacity>
                    <Text className="text-xl font-bold text-gray-800">Edit Variant</Text>
                    <TouchableOpacity onPress={() => setIsEditing(!isEditing)}>
                        <Icon name={isEditing ? "check" : "pencil"} size={24} color="#3B82F6" />
                    </TouchableOpacity>
                </View>
                <Text className="text-gray-600 text-center mt-2">{product.productname}</Text>
                <Text className="text-blue-600 font-semibold text-center">{variantData.variantname}</Text>
            </View>

            <ScrollView
                className="flex-1 p-4"
                contentContainerStyle={{ paddingBottom: 180 }}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
            >
                {/* Basic Information */}
                <View className="bg-white rounded-lg p-4 mb-4 shadow-sm">
                    <Text className="text-lg font-bold text-gray-800 mb-3">Basic Information</Text>

                    <View className="space-y-3">
                        <View>
                            <Text className="text-gray-600 mb-1">Variant Name</Text>
                            <TextInput
                                value={variantData.variantname?.toString()}
                                onChangeText={(text) => handleInputChange('variantname', text)}
                                editable={isEditing}
                                className={`border ${errors.variantname ? 'border-red-500' : 'border-gray-300'} rounded-lg p-3`}
                            />
                            {errors.variantname && <Text className="text-red-500 text-xs mt-1">{errors.variantname}</Text>}
                        </View>

                        <View>
                            <Text className="text-gray-600 mb-1">SKU</Text>
                            <TextInput
                                value={variantData.sku?.toString()}
                                onChangeText={(text) => handleInputChange('sku', text)}
                                editable={isEditing}
                                className="border border-gray-300 rounded-lg p-3"
                            />
                        </View>

                        <View className="flex-row space-x-3">
                            <View className="flex-1 mr-2">
                                <View className="flex-row items-center justify-between mb-1">
                                    <Text className="text-gray-600">Weight</Text>
                                    <View className="flex-row bg-gray-100 rounded-lg p-0.5">
                                        {['kg', 'g'].map((unit) => (
                                            <TouchableOpacity
                                                key={unit}
                                                activeOpacity={0.85}
                                                disabled={!isEditing}
                                                onPress={() => switchWeightUnit(unit)}
                                                className={`px-2.5 py-1 rounded-md ${
                                                    weightUnit === unit ? 'bg-blue-600' : 'bg-transparent'
                                                } ${!isEditing ? 'opacity-60' : ''}`}
                                            >
                                                <Text
                                                    className={`text-xs font-bold ${
                                                        weightUnit === unit ? 'text-white' : 'text-gray-600'
                                                    }`}
                                                >
                                                    {unit === 'kg' ? 'Kg' : 'Gram'}
                                                </Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </View>
                                <TextInput
                                    value={variantData.weight?.toString()}
                                    onChangeText={(text) => handleInputChange('weight', normalizeNumericText(text))}
                                    editable={isEditing}
                                    keyboardType="numeric"
                                    className="border border-gray-300 rounded-lg p-3"
                                />
                                {weightUnit === 'g' && variantData.weight ? (
                                    <Text className="text-xs text-gray-500 mt-1">
                                        Will be saved as {convertWeightToKg(variantData.weight, 'g')} kg
                                    </Text>
                                ) : null}
                            </View>
                            <View className="flex-1 ml-2">
                                <Text className="text-gray-600 mb-1">Dimensions</Text>
                                <TextInput
                                    value={variantData.dimensions?.toString()}
                                    onChangeText={(text) => handleInputChange('dimensions', text)}
                                    editable={isEditing}
                                    className="border border-gray-300 rounded-lg p-3"
                                />
                            </View>
                        </View>
                    </View>
                </View>

                {/* Pricing */}
                <View className="bg-white rounded-lg p-4 mb-4 shadow-sm">
                    <Text className="text-lg font-bold text-gray-800 mb-3">Pricing & Stock</Text>

                    <View className="space-y-3">
                        <View className="flex-row space-x-3">
                            <View className="flex-1 mr-2">
                                <Text className="text-gray-600 mb-1">Base Price (₹)</Text>
                                <TextInput
                                    value={variantData.baseprice?.toString()}
                                    onChangeText={(text) => handleInputChange('baseprice', text)}
                                    editable={isEditing}
                                    keyboardType="numeric"
                                    className={`border ${errors.baseprice ? 'border-red-500' : 'border-gray-300'} rounded-lg p-3`}
                                />
                                {errors.baseprice && <Text className="text-red-500 text-xs mt-1">{errors.baseprice}</Text>}
                            </View>
                            <View className="flex-1 ml-2">
                                <Text className="text-gray-600 mb-1">Selling Price (₹)</Text>
                                <TextInput
                                    value={variantData.sellingprice?.toString()}
                                    onChangeText={(text) => handleInputChange('sellingprice', text)}
                                    editable={isEditing}
                                    keyboardType="numeric"
                                    className={`border ${errors.sellingprice ? 'border-red-500' : 'border-gray-300'} rounded-lg p-3`}
                                />
                                {errors.sellingprice && <Text className="text-red-500 text-xs mt-1">{errors.sellingprice}</Text>}
                            </View>
                        </View>

                        <View className="flex-row space-x-3">
                            <View className="flex-1 mr-2">
                                <Text className="text-gray-600 mb-1">Discount (%)</Text>
                                <TextInput
                                    value={variantData.discountpercentage?.toString()}
                                    onChangeText={(text) => handleInputChange('discountpercentage', text)}
                                    editable={isEditing}
                                    keyboardType="numeric"
                                    className="border border-gray-300 rounded-lg p-3"
                                />
                            </View>
                            <View className="flex-1 ml-2">
                                <Text className="text-gray-600 mb-1">Stock Quantity</Text>
                                <TextInput
                                    value={variantData.stockquantity?.toString()}
                                     onChangeText={(text) => handleInputChange('stockquantity', text)}
                                    editable={isEditing}
                                    keyboardType="numeric"
                                    className="border border-gray-300 rounded-lg p-3"
                                 />
                                 {errors.stockquantity && <Text className="text-red-500 text-xs mt-1">{errors.stockquantity}</Text>}
                            </View>
                        </View>
                    </View>
                </View>

                {/* Variant Attributes */}
                <AttributeSection
                    title="Variant Specifications"
                    attributes={variantAttributes}
                    // editable={isEditing}
                    editable={false}
                    isVariantSection={true}
                />

                {/* Product Attributes */}
                <AttributeSection
                    title="Product Specifications"
                    attributes={productAttributes}
                    editable={false}
                    isVariantSection={true}
                />

                {/* Save Button */}
                {isEditing && (
                    <TouchableOpacity
                        onPress={saveChanges}
                        className="bg-blue-600 py-4 rounded-lg mb-8"
                    >
                        <Text className="text-white font-bold text-center">Save All Changes</Text>
                    </TouchableOpacity>
                )}
            </ScrollView>

            {/* Add Attribute Modal */}
            <Modal visible={showAddAttributeModal} transparent animationType="slide">
                <View className="flex-1 justify-center items-center bg-black bg-opacity-50 p-4">
                    <View className="bg-white w-full max-w-md rounded-xl p-6">
                        <View className="flex-row justify-between items-center mb-4">
                            <Text className="text-xl font-bold text-gray-800">Add New Attribute</Text>
                            <TouchableOpacity onPress={() => setShowAddAttributeModal(false)}>
                                <Icon name="close" size={24} color="#6b7280" />
                            </TouchableOpacity>
                        </View>

                        <View className="space-y-4">
                            <View>
                                <Text className="text-gray-600 mb-2 font-medium">Attribute Name</Text>
                                <TextInput
                                    placeholder="e.g., warranty, color, material"
                                    value={newAttribute.attributename}
                                    onChangeText={(text) => setNewAttribute({...newAttribute, attributename: text})}
                                    className="border border-gray-300 rounded-lg p-3"
                                />
                            </View>

                            <View>
                                <Text className="text-gray-600 mb-2 font-medium">Attribute Value</Text>
                                <TextInput
                                    placeholder="e.g., 2 years, Black, Plastic"
                                    value={newAttribute.attributevalue}
                                    onChangeText={(text) => setNewAttribute({...newAttribute, attributevalue: text})}
                                    className="border border-gray-300 rounded-lg p-3"
                                />
                            </View>

                            <View>
                                <Text className="text-gray-600 mb-2 font-medium">Display Order (optional)</Text>
                                <TextInput
                                    placeholder="e.g., 5"
                                    value={newAttribute.displayorder}
                                    onChangeText={(text) => setNewAttribute({...newAttribute, displayorder: text})}
                                    keyboardType="numeric"
                                    className="border border-gray-300 rounded-lg p-3"
                                />
                            </View>
                        </View>

                        <View className="flex-row space-x-3 mt-6">
                            <TouchableOpacity 
                                onPress={() => setShowAddAttributeModal(false)}
                                className="flex-1 bg-gray-200 py-3 rounded-lg"
                            >
                                <Text className="text-gray-800 font-semibold text-center">Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                onPress={handleAddAttribute}
                                className="flex-1 bg-green-600 py-3 rounded-lg"
                            >
                                <Text className="text-white font-semibold text-center">Add Attribute</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>
        </KeyboardAvoidingView>
    );
};

export default VariantEditScreen;
