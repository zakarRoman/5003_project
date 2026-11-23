"""Pydantic request schemas for Order and Customer administration."""

from __future__ import annotations

from typing import Optional
from pydantic import BaseModel, Field


class OrderItemCreate(BaseModel):
    product_id: str = Field(..., min_length=1)
    seller_id: str = Field(..., min_length=1)
    shipping_limit_date: Optional[str] = None
    price: float = Field(..., ge=0)
    freight_value: float = Field(0.0, ge=0)


class OrderPaymentCreate(BaseModel):
    payment_type: str = Field(..., min_length=1)
    payment_installments: int = Field(1, ge=1)
    payment_value: float = Field(..., ge=0)


class OrderCreate(BaseModel):
    order_id: Optional[str] = None
    customer_id: str = Field(..., min_length=1)
    order_status: str = Field("created", min_length=1)
    order_purchase_timestamp: Optional[str] = None
    order_approved_at: Optional[str] = None
    order_delivered_carrier_date: Optional[str] = None
    order_delivered_customer_date: Optional[str] = None
    order_estimated_delivery_date: Optional[str] = None
    items: list[OrderItemCreate] = Field(default_factory=list)
    payment: Optional[OrderPaymentCreate] = None


class OrderUpdate(BaseModel):
    order_status: Optional[str] = Field(None, min_length=1)
    order_approved_at: Optional[str] = None
    order_delivered_carrier_date: Optional[str] = None
    order_delivered_customer_date: Optional[str] = None
    order_estimated_delivery_date: Optional[str] = None


class CustomerCreate(BaseModel):
    customer_id: Optional[str] = None
    customer_unique_id: Optional[str] = None
    customer_zip_code_prefix: str = Field(..., min_length=1, max_length=16)
    customer_city: str = Field(..., min_length=1, max_length=128)
    customer_state: str = Field(..., min_length=2, max_length=4)


class CustomerUpdate(BaseModel):
    customer_zip_code_prefix: Optional[str] = Field(None, min_length=1, max_length=16)
    customer_city: Optional[str] = Field(None, min_length=1, max_length=128)
    customer_state: Optional[str] = Field(None, min_length=2, max_length=4)
