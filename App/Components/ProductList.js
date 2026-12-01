// ProductList.js
import React, { useEffect, useState } from "react";
import {
  FlatList,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  Button,
} from "react-native";
import ProductCard from "./ProductCard";
import { useNavigation } from "@react-navigation/native";
import Storage from "../../App_Utils/Services/StorageService";
import { Image } from "expo-image";
export default function ProductList({ type, products, onAdd, setrefresh, searchQuery = "" }) {
  const nav = useNavigation();
  const [ROLE, setROLE] = useState(null);
  const safeProducts = Array.isArray(products)
    ? products.filter((item) => item && (item.productid || item.transid))
    : [];
  //const ROLE = "ADMIN";
  const getRole = async () => {
    var ROLE = await Storage.getData("ROLE");
    // console.log(ROLE);
    setROLE(ROLE);
  };


  useEffect(() => {
    getRole();
  }, []);

  //console.log(ROLE)
  if (safeProducts.length < 1 && ROLE !== "ADMIN") {
    const isSearching = Boolean(searchQuery.trim());
    return (
      <View className="px-6 py-14 items-center">
        <Text className="text-xl font-semibold text-center text-gray-600">
          {isSearching ? "No matching products found" : "No Products Available..."}
        </Text>
        {isSearching ? (
          <Text className="text-sm text-gray-500 text-center mt-2">
            Try another product name, code, description, or variant.
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <>
      {/* Add Section Button */}
      {ROLE == "ADMIN" && (
        <View className="m-1">
          <Button
            title="Add New Product"
            // Product-specific creation must use the legacy NewProduct form.
            // It contains the price/stock/discount fields and the BUG-050
            // validation and API-response handling. Products_New is the
            // catalog metadata form and does not support this flow.
            onPress={() => nav.navigate("NewProduct", { typedata: type })}
          />
        </View>
      )}

      <View className="pb-0">
        <FlatList
          data={safeProducts}
          keyExtractor={(item, index) => String(item?.productid || item?.transid || index)}
          renderItem={({ item }) => <ProductCard product={item} onAdd={onAdd} setrefresh={setrefresh} />}
          numColumns={2}
          contentContainerStyle={{ padding: 0, paddingBottom: 20 }}
          showsVerticalScrollIndicator={false}
          ListFooterComponent={
            <View className="h-72" />
          }
        />


      </View>


    </>
  );
}
