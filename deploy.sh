#!/bin/bash

# Colores
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuración
SERVICE_NAME="products-ms"
AWS_REGION=${AWS_REGION:-us-east-1}
IMAGE_TAG=${1:-latest}

echo -e "${BLUE}================================${NC}"
echo -e "${BLUE}   Products Service Deploy${NC}"
echo -e "${BLUE}================================${NC}\n"

# Verificar si AWS CLI está configurado
echo -e "${YELLOW}🔍 Verificando AWS CLI...${NC}"
if ! aws sts get-caller-identity > /dev/null 2>&1; then
  echo -e "${RED}❌ Error: AWS CLI no configurado. Ejecuta 'aws configure'${NC}"
  exit 1
fi
echo -e "${GREEN}✅ AWS CLI configurado${NC}\n"

# Obtener ECR URI
echo -e "${YELLOW}📦 Obteniendo ECR repository URI...${NC}"
ECR_URI=$(aws cloudformation describe-stacks \
  --stack-name ${SERVICE_NAME}-compute \
  --query "Stacks[0].Outputs[?OutputKey=='RepositoryUri'].OutputValue" \
  --output text \
  --region $AWS_REGION 2>/dev/null)

if [ -z "$ECR_URI" ]; then
  echo -e "${RED}❌ Error: No se pudo obtener ECR URI.${NC}"
  echo -e "${YELLOW}   ¿Ya desplegaste los stacks de CDK?${NC}"
  echo -e "${YELLOW}   Ejecuta: cd infrastructure && npx cdk deploy --all${NC}"
  exit 1
fi
echo -e "${GREEN}✅ ECR URI: $ECR_URI${NC}\n"

# Login a ECR
echo -e "${YELLOW}🔐 Logging in to ECR...${NC}"
aws ecr get-login-password --region $AWS_REGION | \
  docker login --username AWS --password-stdin $ECR_URI

if [ $? -ne 0 ]; then
  echo -e "${RED}❌ Error: Login a ECR falló${NC}"
  exit 1
fi
echo -e "${GREEN}✅ Login exitoso${NC}\n"

# Build de la imagen
echo -e "${YELLOW}🔨 Building Docker image...${NC}"
docker build -t ${SERVICE_NAME}:${IMAGE_TAG} .

if [ $? -ne 0 ]; then
  echo -e "${RED}❌ Error: Build de Docker falló${NC}"
  exit 1
fi
echo -e "${GREEN}✅ Imagen construida: ${SERVICE_NAME}:${IMAGE_TAG}${NC}\n"

# Tag de la imagen
echo -e "${YELLOW}🏷️  Tagging image...${NC}"
docker tag ${SERVICE_NAME}:${IMAGE_TAG} ${ECR_URI}:${IMAGE_TAG}
echo -e "${GREEN}✅ Tag aplicado${NC}\n"

# Push a ECR
echo -e "${YELLOW}📤 Pushing image to ECR...${NC}"
docker push ${ECR_URI}:${IMAGE_TAG}

if [ $? -ne 0 ]; then
  echo -e "${RED}❌ Error: Push a ECR falló${NC}"
  exit 1
fi
echo -e "${GREEN}✅ Imagen pusheada: ${ECR_URI}:${IMAGE_TAG}${NC}\n"

# Obtener info del cluster y servicio
CLUSTER_NAME=$(aws cloudformation describe-stacks \
  --stack-name ${SERVICE_NAME}-compute \
  --query "Stacks[0].Outputs[?OutputKey=='ClusterName'].OutputValue" \
  --output text \
  --region $AWS_REGION 2>/dev/null)

SERVICE_NAME_ECS=$(aws cloudformation describe-stacks \
  --stack-name ${SERVICE_NAME}-compute \
  --query "Stacks[0].Outputs[?OutputKey=='ServiceName'].OutputValue" \
  --output text \
  --region $AWS_REGION 2>/dev/null)

# Force new deployment en ECS
if [ -n "$CLUSTER_NAME" ] && [ -n "$SERVICE_NAME_ECS" ]; then
  echo -e "${YELLOW}🔄 Triggering ECS deployment...${NC}"
  
  aws ecs update-service \
    --cluster $CLUSTER_NAME \
    --service $SERVICE_NAME_ECS \
    --force-new-deployment \
    --region $AWS_REGION > /dev/null 2>&1

  if [ $? -eq 0 ]; then
    echo -e "${GREEN}✅ ECS deployment iniciado${NC}\n"
    
    # Mostrar URL del ALB
    ALB_DNS=$(aws cloudformation describe-stacks \
      --stack-name ${SERVICE_NAME}-compute \
      --query "Stacks[0].Outputs[?OutputKey=='LoadBalancerDNS'].OutputValue" \
      --output text \
      --region $AWS_REGION 2>/dev/null)
    
    if [ -n "$ALB_DNS" ]; then
      echo -e "${BLUE}================================${NC}"
      echo -e "${GREEN}🎉 Deploy completado!${NC}\n"
      echo -e "${YELLOW}🌐 URL del servicio:${NC}"
      echo -e "   http://${ALB_DNS}/health"
      echo -e "   http://${ALB_DNS}/products\n"
      echo -e "${YELLOW}📊 Ver logs:${NC}"
      echo -e "   aws logs tail /ecs/${SERVICE_NAME} --follow\n"
      echo -e "${BLUE}================================${NC}"
    fi
  else
    echo -e "${YELLOW}⚠️  No se pudo actualizar el servicio ECS automáticamente${NC}"
    echo -e "${YELLOW}   El servicio se actualizará en el próximo health check${NC}\n"
  fi
else
  echo -e "${YELLOW}⚠️  Imagen pusheada pero servicio ECS no encontrado${NC}"
  echo -e "${YELLOW}   Puede que aún no hayas deployado el compute stack${NC}\n"
fi

echo -e "${GREEN}✅ Proceso completado${NC}"