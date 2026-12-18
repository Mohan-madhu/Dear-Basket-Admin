import React, { useEffect, useState } from 'react';
import { getImageUrl } from '../../config';
import { View, Text, TouchableOpacity, Alert } from 'react-native';
import { Image } from "expo-image";
import { Ionicons } from '@expo/vector-icons';
import { createLogger } from '../../App_Utils/Utils/logger';
import { useLoading } from '../../App_Utils/Contexts/LoadingContext';
import { API } from '../../App_Utils/Services/APIService';
import Storage from '../../App_Utils/Services/StorageService';
import { useDispatch, useSelector } from "react-redux";
import Animated, { 
  useSharedValue, 
  withSpring, 
  useAnimatedStyle 
} from "react-native-reanimated";
import { addToFavorites, removeFromFavorites } from '../Redux/FavouriteReducer';

const ProductVariantCard = ({ variant, isActive, handleEditVariant, canManage = false }) => {
  const variantImages = Array.isArray(variant?.images) ? variant.images.filter(Boolean) : [];
  const dispatch = useDispatch();
  const { favorites } = useSelector((state) => state.favorites); // Adjust based on your Redux structure
  
  const hasDiscount = variant.discountpercentage > 0;
  const sellingPrice = Number(variant.sellingprice || 0);
  const basePrice = Number(variant.baseprice || 0);
  const log = createLogger("ProductVariantCard");
  const { setLoading } = useLoading();

  const [USER, setUSER] = useState("");

  // Animation values
  const heartScale = useSharedValue(1);
  const isFavorite = favorites.some(fav => fav.variantid === variant.variantid);

  const heartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  // The parent owns the authorization decision. Do not let this presentational
  // card make a separate, potentially stale role lookup.
  useEffect(() => {
    Storage.getData("USER").then(setUSER).catch((error) => log("Error getting user:", error));
  }, []);

  const toggleFavorite = () => {
    // Animate the heart
    heartScale.value = withSpring(1.3, { damping: 2 }, () => {
      heartScale.value = withSpring(1, { damping: 10 });
    });

    if (!isFavorite) {
      log("Added to favorites from variant card:", variant.variantname);
      
      const favoriteItem = {
        variantid: variant.variantid,
        variantname: variant.variantname,
        price: variant.sellingprice,
        baseprice: variant.baseprice,
        discount: variant.discountpercentage,
        quantity: variant.stockquantity,
        imageurl: variant.images?.[0],
        orderquantity: 1,
        // Add other necessary product fields if needed
      };
      dispatch(addToFavorites(favoriteItem));
    } else {
      log("Removed from favorites from variant card:", variant.variantname);
      dispatch(removeFromFavorites({ variantid: variant.variantid }));
    }
  };

  const handleDelete = (variant) => {
    Alert.alert(
      "Confirm Delete",
      "Are you sure you want to delete this variant?",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            if (onDelete) {
              onDelete(variant);
            } else {
              // Default delete behavior if no prop provided
              //   dispatch(removeFromCart(product));
            }
          },
        },
      ]
    );
  };

  const onDelete = async (product) => {
    try {
      log("Deleting Variant : " + product.variantid)
      setLoading(true, "Deleting Variant...");
      const del = await API.PUT("ProductVariant/status", { variantid: product.variantid, isactive: 0, luu: USER });
      log(del);
      setLoading(false);
      Alert.alert("Message", del.message);
      //nav.goBack();
      // setrefresh(prev => prev + 1)
    } catch (error) {
      console.error("Error Deleting Product:", error);
      Alert.alert("Error", "Failed to Delete Product.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View className={`w-64 p-4 rounded-xl border-2 ${isActive ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'} shadow-sm`}>
      {/* Image with action buttons overlay */}
      <View className="relative mb-3">
        <Image
          cachePolicy="memory-disk"
           source={variantImages[0] ? { uri: getImageUrl(variantImages[0]) } : require('../../assets/icon.png')}
          style={{
            width: "100%",
            height: 128,
            borderRadius: 8,
          }}
          contentFit='cover'
        />

        {/* Edit and Delete buttons in top right corner */}
        {canManage && (
          <View className="absolute top-1 right-1 flex-row bg-white/80 rounded-md p-1">
            <TouchableOpacity
              onPress={() => handleEditVariant(variant)}
              className="p-1 rounded-md bg-blue-100 mr-1"
            >
              <Ionicons name="pencil" size={16} color="#3b82f6" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => handleDelete(variant)}
              className="p-1 rounded-md bg-red-100"
            >
              <Ionicons name="trash" size={16} color="#ef4444" />
            </TouchableOpacity>
          </View>
        )}

        {/* Favorite Heart Icon */}
        <TouchableOpacity
          onPress={toggleFavorite}
          className="absolute bottom-1 right-1 bg-white/90 p-1.5 rounded-full shadow-sm"
        >
          <Animated.View style={heartStyle}>
            <Ionicons
              name={isFavorite ? "heart" : "heart-outline"}
              size={16}
              color={isFavorite ? "#ef4444" : "#4b5563"}
            />
          </Animated.View>
        </TouchableOpacity>
      </View>

      {/* Product name */}
      <Text className={`text-sm font-bold ${isActive ? 'text-blue-700' : 'text-gray-800'} mb-1`}>
        {variant.variantname}
      </Text>

      {/* Price section */}
      <View className="flex-row items-center mb-1">
        <Text className="text-base font-bold text-gray-900 mr-2">
          ₹{sellingPrice.toFixed(2)}
        </Text>
        {hasDiscount && (
          <Text className="text-xs text-gray-500 line-through">
            ₹{basePrice.toFixed(2)}
          </Text>
        )}
      </View>

      {/* Discount badge */}
      {hasDiscount && (
        <View className="bg-green-100 px-2 py-1 rounded-full self-start mb-2">
          <Text className="text-green-800 text-xs font-medium">
            {variant.discountpercentage}% OFF
          </Text>
        </View>
      )}

      {/* Stock information */}
      <View className="flex-row justify-between items-center mt-1">
        <Text className="text-xs text-gray-500">In Stock:</Text>
        <Text className={`text-xs font-medium ${variant.stockquantity > 10 ? 'text-green-600' : 'text-amber-600'}`}>
          {variant.stockquantity} units
        </Text>
      </View>
    </View>
  );
};

export default ProductVariantCard;
